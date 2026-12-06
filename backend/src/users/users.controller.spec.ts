import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { UserRole } from '@prisma/client';

describe('UsersController', () => {
  let controller: UsersController;
  let usersService: {
    findAll: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
    changePassword: jest.Mock;
  };

  const currentUser = { id: 'admin-1', role: UserRole.Admin };

  beforeEach(async () => {
    usersService = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
      changePassword: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersService }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should delegate all user endpoints to UsersService', async () => {
    usersService.findAll.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20, totalPages: 0 });
    expect(await controller.findAll({ page: 1 } as any)).toEqual({
      data: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 0,
    });

    usersService.findOne.mockResolvedValue({ id: 'u1', name: 'User 1' });
    expect(await controller.findOne('u1')).toEqual({ id: 'u1', name: 'User 1' });

    usersService.create.mockResolvedValue({ id: 'u2', email: 'new@example.com' });
    expect(await controller.create({ email: 'new@example.com' } as any)).toEqual({
      id: 'u2',
      email: 'new@example.com',
    });

    usersService.update.mockResolvedValue({ id: 'u2', name: 'Updated' });
    expect(await controller.update('u2', { name: 'Updated' } as any, currentUser)).toEqual({
      id: 'u2',
      name: 'Updated',
    });
    expect(usersService.update).toHaveBeenCalledWith('u2', { name: 'Updated' }, currentUser);

    usersService.remove.mockResolvedValue({ message: 'Deleted' });
    expect(await controller.remove('u2', currentUser)).toEqual({ message: 'Deleted' });
    expect(usersService.remove).toHaveBeenCalledWith('u2', currentUser);

    usersService.changePassword.mockResolvedValue({ message: 'Password updated' });
    expect(
      await controller.changePassword('u2', { newPassword: 'Password123!' } as any, currentUser),
    ).toEqual({ message: 'Password updated' });
    expect(usersService.changePassword).toHaveBeenCalledWith(
      'u2',
      { newPassword: 'Password123!' },
      currentUser,
    );
  });
});
