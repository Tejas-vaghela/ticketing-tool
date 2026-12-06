import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';
import { NotificationType } from '@prisma/client';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prisma: any;

  const mockNotification = {
    id: 'notif-1',
    userId: 'user-1',
    title: 'Ticket Assigned',
    message: 'You have been assigned to PROJ-101',
    type: NotificationType.assignment,
    read: false,
    issueId: 'issue-101',
    createdAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      notification: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
        count: jest.fn(),
      },
      user: {
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllForUser & getUnreadCount', () => {
    it('should return list of notifications for user and unread count', async () => {
      prisma.notification.findMany.mockResolvedValue([mockNotification]);
      prisma.notification.count.mockResolvedValue(4);

      const result = await service.findAllForUser('user-1');
      expect(result).toEqual([mockNotification]);

      const countRes = await service.getUnreadCount('user-1');
      expect(countRes).toEqual({ count: 4 });
    });
  });

  describe('markAsRead & markAllAsRead', () => {
    it('should mark unread notification as read and remain idempotent if already read', async () => {
      prisma.notification.findUnique.mockResolvedValueOnce(mockNotification);
      prisma.notification.update.mockResolvedValueOnce({ ...mockNotification, read: true });

      const result = await service.markAsRead('notif-1', 'user-1');
      expect(result.read).toBe(true);

      prisma.notification.findUnique.mockResolvedValueOnce({ ...mockNotification, read: true });
      const idempotent = await service.markAsRead('notif-1', 'user-1');
      expect(idempotent.read).toBe(true);
      expect(prisma.notification.update).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException if notification is missing or belongs to another user', async () => {
      prisma.notification.findUnique.mockResolvedValueOnce(null);
      await expect(service.markAsRead('non-existent', 'user-1')).rejects.toThrow(NotFoundException);

      prisma.notification.findUnique.mockResolvedValueOnce(mockNotification);
      await expect(service.markAsRead('notif-1', 'other-user')).rejects.toThrow(NotFoundException);
    });

    it('should update all unread notifications for user', async () => {
      prisma.notification.updateMany.mockResolvedValue({ count: 5 });
      expect(await service.markAllAsRead('user-1')).toEqual({ success: true, count: 5 });
    });
  });

  describe('createNotification & sendSystemAlert', () => {
    it('should suppress self-notifications, create notifications, and rethrow DB errors', async () => {
      expect(
        await service.createNotification({
          userId: 'user-1',
          actorId: 'user-1',
          title: 'Self',
          message: 'Self',
        }),
      ).toBeNull();

      prisma.notification.create.mockResolvedValueOnce(mockNotification);
      expect(
        await service.createNotification({
          userId: 'user-1',
          actorId: 'user-2',
          title: 'Ticket Assigned',
          message: 'Assigned',
        }),
      ).toEqual(mockNotification);

      prisma.notification.create.mockRejectedValueOnce(new Error('DB write error'));
      await expect(
        service.createNotification({
          userId: 'user-1',
          title: 'Alert',
          message: 'Fail',
        }),
      ).rejects.toThrow('DB write error');
    });

    it('should send targeted system alerts and broadcast to all users when targetUserIds is omitted', async () => {
      prisma.notification.create.mockResolvedValue(mockNotification);

      const targeted = await service.sendSystemAlert(
        { title: 'Maintenance', message: 'Window tonight', targetUserIds: ['u1', 'admin-1'] },
        'admin-1',
      );
      expect(targeted).toEqual({ success: true, count: 1, recipients: ['u1', 'admin-1'] });

      prisma.user.findMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);
      const broadcast = await service.sendSystemAlert({ title: 'Notice', message: 'All users' });
      expect(broadcast).toEqual({ success: true, count: 2, recipients: ['u1', 'u2'] });
    });
  });
});
