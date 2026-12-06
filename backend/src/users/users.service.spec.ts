import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { UserRole, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('UsersService', () => {
  let service: UsersService;
  let prisma: any;

  const mockSafeUser = {
    id: 'user-1',
    name: 'Tejas Vaghela',
    email: 'admin@example.com',
    role: UserRole.Admin,
    department: 'Engineering',
    supportLevels: ['L1', 'L2'],
    avatar: 'https://avatar.url',
    timezone: 'UTC',
    status: 'Active',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      issue: {
        count: jest.fn().mockResolvedValue(0),
      },
      project: {
        count: jest.fn().mockResolvedValue(0),
      },
      comment: {
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll & findOne', () => {
    it('should return paginated user list with all optional filters', async () => {
      prisma.$transaction.mockResolvedValue([[mockSafeUser], 1]);

      const result = await service.findAll({
        page: 1,
        limit: 10,
        role: UserRole.Admin,
        status: 'Active',
        supportLevel: 'L1',
        department: 'Eng',
        search: 'tejas',
      });

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(result.data).toEqual([mockSafeUser]);
      expect(result.total).toBe(1);
      expect(result.totalPages).toBe(1);
    });

    it('should return user if found or throw NotFoundException', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(mockSafeUser);
      expect(await service.findOne('user-1')).toEqual(mockSafeUser);

      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.findOne('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should hash password and create a user', async () => {
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      prisma.user.create.mockResolvedValue(mockSafeUser);

      const result = await service.create({
        name: 'Tejas Vaghela',
        email: 'Admin@Example.com',
        password: 'PlainTextPassword123!',
        department: 'Engineering',
        role: UserRole.Admin,
      });

      expect(bcrypt.hash).toHaveBeenCalledWith('PlainTextPassword123!', 10);
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'admin@example.com',
            password: 'hashed-password',
          }),
        }),
      );
      expect(result).toEqual(mockSafeUser);
    });
  });

  describe('update', () => {
    it('should allow Admin/PM to update profile fields and roles, and throw NotFoundException if missing', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.update('missing', { name: 'X' }, { id: 'admin', role: UserRole.Admin }),
      ).rejects.toThrow(NotFoundException);

      prisma.user.findUnique.mockResolvedValueOnce(mockSafeUser);
      prisma.user.update.mockResolvedValueOnce({ ...mockSafeUser, name: 'Updated Name', role: UserRole.Developer });

      const result = await service.update(
        'user-1',
        {
          name: 'Updated Name',
          email: 'NEW@Example.com',
          department: 'Platform',
          supportLevels: ['L2'],
          avatar: 'https://img',
          timezone: 'IST',
          status: UserStatus.Offline,
          role: UserRole.Developer,
        },
        { sub: 'admin-id', role: UserRole.Admin },
      );

      expect(result.name).toBe('Updated Name');
    });

    it('should enforce authorization checks for non-admins', async () => {
      prisma.user.findUnique.mockResolvedValue(mockSafeUser);

      await expect(
        service.update('user-1', { name: 'Hacked' }, { id: 'user-2', role: UserRole.Viewer }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.update('user-1', { role: UserRole.Admin }, { id: 'user-1', role: UserRole.Project_Manager }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.update('user-1', { role: UserRole.Developer }, { id: 'user-1', role: UserRole.Viewer }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('remove', () => {
    it('should enforce not found, self-delete, last Admin, project lead, reported issues, and comments guards', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.remove('missing', { id: 'admin-id', role: UserRole.Admin }),
      ).rejects.toThrow(NotFoundException);

      prisma.user.findUnique.mockResolvedValueOnce({ ...mockSafeUser, id: 'admin-id' });
      await expect(
        service.remove('admin-id', { id: 'admin-id', role: UserRole.Admin }),
      ).rejects.toThrow(BadRequestException);

      prisma.user.findUnique.mockResolvedValueOnce({ ...mockSafeUser, id: 'admin-2', role: UserRole.Admin });
      prisma.user.count.mockResolvedValueOnce(1);
      await expect(
        service.remove('admin-2', { id: 'admin-id', role: UserRole.Admin }),
      ).rejects.toThrow(BadRequestException);

      prisma.user.findUnique.mockResolvedValueOnce({ ...mockSafeUser, role: UserRole.Viewer });
      prisma.project.count.mockResolvedValueOnce(2);
      await expect(
        service.remove('user-2', { id: 'admin-id', role: UserRole.Admin }),
      ).rejects.toThrow(BadRequestException);

      prisma.user.findUnique.mockResolvedValueOnce({ ...mockSafeUser, role: UserRole.Viewer });
      prisma.project.count.mockResolvedValueOnce(0);
      prisma.issue.count.mockResolvedValueOnce(3);
      await expect(
        service.remove('user-2', { id: 'admin-id', role: UserRole.Admin }),
      ).rejects.toThrow(BadRequestException);

      prisma.user.findUnique.mockResolvedValueOnce({ ...mockSafeUser, role: UserRole.Viewer });
      prisma.project.count.mockResolvedValueOnce(0);
      prisma.issue.count.mockResolvedValueOnce(0);
      prisma.comment.count.mockResolvedValueOnce(4);
      await expect(
        service.remove('user-2', { id: 'admin-id', role: UserRole.Admin }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should delete user when all dependency checks pass', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...mockSafeUser, role: UserRole.Viewer });
      prisma.project.count.mockResolvedValue(0);
      prisma.issue.count.mockResolvedValue(0);
      prisma.comment.count.mockResolvedValue(0);
      prisma.user.delete.mockResolvedValue(mockSafeUser);

      const result = await service.remove('user-2', { id: 'admin-id', role: UserRole.Admin });
      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'user-2' } });
      expect(result.message).toContain('permanently deleted');
    });
  });

  describe('changePassword', () => {
    it('should validate confirmPassword, target existence, and self/Admin permissions', async () => {
      await expect(
        service.changePassword(
          'u1',
          { newPassword: 'Password123!', confirmPassword: 'Different123!' },
          { id: 'u1', role: UserRole.Developer },
        ),
      ).rejects.toThrow(BadRequestException);

      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.changePassword('missing', { newPassword: 'Password123!' }, { id: 'admin', role: UserRole.Admin }),
      ).rejects.toThrow(NotFoundException);

      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', password: '$2b$10$hash' });
      await expect(
        service.changePassword('u1', { newPassword: 'Password123!' }, { id: 'u2', role: UserRole.Developer }),
      ).rejects.toThrow(ForbiddenException);

      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', password: '$2b$10$hash' });
      await expect(
        service.changePassword('u1', { newPassword: 'Password123!' }, { id: 'u1', role: UserRole.Developer }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should verify bcrypt and legacy plaintext currentPassword and allow Admin reset', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValueOnce(false);
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', password: '$2b$10$hash' });
      await expect(
        service.changePassword(
          'u1',
          { currentPassword: 'wrong', newPassword: 'NewPassword123!' },
          { id: 'u1', role: UserRole.Developer },
        ),
      ).rejects.toThrow(BadRequestException);

      (bcrypt.hash as jest.Mock).mockResolvedValue('new-hash');
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', password: 'legacy-plaintext-password' });
      prisma.user.update.mockResolvedValueOnce({ id: 'u1' });
      const selfRes = await service.changePassword(
        'u1',
        { currentPassword: 'legacy-plaintext-password', newPassword: 'NewPassword123!' },
        { id: 'u1', role: UserRole.Developer },
      );
      expect(selfRes.message).toBe('Password updated successfully.');

      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u2', password: '$2b$10$old' });
      prisma.user.update.mockResolvedValueOnce({ id: 'u2' });
      const adminReset = await service.changePassword(
        'u2',
        { newPassword: 'AdminReset123!' },
        { sub: 'admin-1', role: UserRole.Admin },
      );
      expect(adminReset.message).toBe('Password updated successfully.');
    });
  });
});
