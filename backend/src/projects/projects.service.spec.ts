import { Test, TestingModule } from '@nestjs/testing';
import { ProjectsService } from './projects.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ProjectStatus } from '@prisma/client';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let prisma: any;

  const mockProject = {
    id: 'proj-1',
    key: 'PROJ',
    name: 'Core Platform',
    description: 'Ticketing Platform',
    category: 'Software',
    leadId: 'user-1',
    status: ProjectStatus.Active,
    createdDate: new Date(),
    updatedDate: new Date(),
    lead: { id: 'user-1', name: 'Tejas Vaghela', email: 'admin@example.com', role: 'Admin', avatar: '' },
    members: [{ id: 'user-1', name: 'Tejas Vaghela', email: 'admin@example.com', role: 'Admin', avatar: '' }],
    _count: { issues: 10, sprints: 2, epics: 1 },
  };

  beforeEach(async () => {
    prisma = {
      project: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'user-1' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'user-1' }]),
      },
      issue: {
        count: jest.fn().mockResolvedValue(5),
        groupBy: jest.fn().mockResolvedValue([{ projectId: 'proj-1', _count: { _all: 5 } }]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should filter by search, status, category and return active issue counts', async () => {
      prisma.project.findMany.mockResolvedValue([mockProject]);
      prisma.issue.groupBy.mockResolvedValue([{ projectId: 'proj-1', _count: { _all: 5 } }]);

      const result = await service.findAll({
        q: 'PROJ',
        status: ProjectStatus.Active,
        category: 'Software',
        page: 1,
        limit: 20,
      });

      expect(result).toHaveLength(1);
      expect(result[0].activeIssueCount).toBe(5);
      expect(result[0].memberIds).toEqual(['user-1']);
    });

    it('should return empty array without querying groupBy when no projects match', async () => {
      prisma.project.findMany.mockResolvedValue([]);
      const result = await service.findAll({});
      expect(result).toEqual([]);
      expect(prisma.issue.groupBy).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return project details with metrics', async () => {
      prisma.project.findFirst.mockResolvedValue({ ...mockProject, sprints: [], epics: [] });
      prisma.issue.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(3);

      const result = await service.findOne('proj-1');
      expect(result.metrics).toEqual({
        totalIssues: 10,
        openIssues: 3,
        inProgressIssues: 4,
        resolvedIssues: 3,
      });
    });

    it('should throw NotFoundException if project not found', async () => {
      prisma.project.findFirst.mockResolvedValue(null);
      await expect(service.findOne('invalid-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a project and auto-include leadId in members', async () => {
      prisma.project.findUnique.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
      prisma.user.findMany.mockResolvedValue([{ id: 'user-1' }, { id: 'user-2' }]);
      prisma.project.create.mockResolvedValue(mockProject);

      const result = await service.create({
        key: 'proj',
        name: 'Core Platform',
        leadId: 'user-1',
        memberIds: ['user-2'],
      });

      expect(prisma.project.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ key: 'PROJ' }),
        }),
      );
      expect(result.key).toBe('PROJ');
    });

    it('should throw ConflictException on duplicate key and BadRequestException if lead user missing', async () => {
      prisma.project.findUnique.mockResolvedValueOnce(mockProject);
      await expect(
        service.create({ key: 'PROJ', name: 'Duplicate', leadId: 'user-1' }),
      ).rejects.toThrow(ConflictException);

      prisma.project.findUnique.mockResolvedValueOnce(null);
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.create({ key: 'NEWP', name: 'No Lead', leadId: 'missing-user' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('should update all project fields including lead and members', async () => {
      prisma.project.findUnique.mockResolvedValue(mockProject);
      prisma.user.findUnique.mockResolvedValue({ id: 'user-2' });
      prisma.user.findMany.mockResolvedValue([{ id: 'user-2' }, { id: 'user-3' }]);
      prisma.project.update.mockResolvedValue({
        ...mockProject,
        name: 'Updated Platform Name',
        leadId: 'user-2',
      });

      const result = await service.update('proj-1', {
        name: ' Updated Platform Name ',
        description: ' New desc ',
        category: ' Platform ',
        status: ProjectStatus.Completed,
        leadId: 'user-2',
        memberIds: ['user-3'],
      });

      expect(result.name).toBe('Updated Platform Name');
    });

    it('should throw NotFoundException if project missing or BadRequestException if new lead user missing', async () => {
      prisma.project.findUnique.mockResolvedValueOnce(null);
      await expect(service.update('invalid-id', { name: 'Test' })).rejects.toThrow(NotFoundException);

      prisma.project.findUnique.mockResolvedValueOnce(mockProject);
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.update('proj-1', { leadId: 'bad-lead' })).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should delete project or throw NotFoundException if missing', async () => {
      prisma.project.findUnique.mockResolvedValueOnce(mockProject);
      prisma.project.delete.mockResolvedValueOnce(mockProject);
      const result = await service.remove('proj-1');
      expect(result.message).toContain('permanently deleted');

      prisma.project.findUnique.mockResolvedValueOnce(null);
      await expect(service.remove('invalid-id')).rejects.toThrow(NotFoundException);
    });
  });
});
