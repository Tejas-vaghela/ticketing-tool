import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

describe('NotificationsController', () => {
  let controller: NotificationsController;
  let notificationsService: {
    findAllForUser: jest.Mock;
    getUnreadCount: jest.Mock;
    markAsRead: jest.Mock;
    markAllAsRead: jest.Mock;
    sendSystemAlert: jest.Mock;
  };

  beforeEach(async () => {
    notificationsService = {
      findAllForUser: jest.fn(),
      getUnreadCount: jest.fn(),
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      sendSystemAlert: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [{ provide: NotificationsService, useValue: notificationsService }],
    }).compile();

    controller = module.get<NotificationsController>(NotificationsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should delegate all notification endpoints to NotificationsService', async () => {
    notificationsService.findAllForUser.mockResolvedValue([{ id: 'n1' }]);
    expect(await controller.findAll({ id: 'u1' })).toEqual([{ id: 'n1' }]);

    notificationsService.getUnreadCount.mockResolvedValue({ count: 3 });
    expect(await controller.getUnreadCount({ id: 'u1' })).toEqual({ count: 3, unreadCount: 3 });

    notificationsService.markAsRead.mockResolvedValue({ id: 'n1', read: true });
    expect(await controller.markAsRead('n1', { id: 'u1' })).toEqual({ id: 'n1', read: true });

    notificationsService.markAllAsRead.mockResolvedValue({ success: true, count: 3 });
    expect(await controller.markAllAsRead({ id: 'u1' })).toEqual({ success: true, count: 3 });

    notificationsService.sendSystemAlert.mockResolvedValue({
      success: true,
      count: 2,
      recipients: ['u1', 'u2'],
    });
    expect(
      await controller.sendSystemAlert({ title: 'Alert', message: 'Maintenance' }, { id: 'admin-1' }),
    ).toEqual({ success: true, count: 2, recipients: ['u1', 'u2'] });
  });
});
