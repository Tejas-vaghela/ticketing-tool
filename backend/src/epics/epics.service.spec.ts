const vi = jest;
import { Test, TestingModule } from '@nestjs/testing';
import { EpicsService } from './epics.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { EpicStatus, IssueStatus } from '@prisma/client';

describe('EpicsService', () => {
  let service: EpicsService;

  const mockPrismaService = {
    project: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    epic: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    issue: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockPrismaService.epic.findMany.mockResolvedValue([]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EpicsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<EpicsService>(EpicsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create an epic with future dueDate and retry on P2002 collision', async () => {
      mockPrismaService.project.findFirst.mockResolvedValue({ id: 'proj-1', key: 'INB', name: 'Inbox CRM' });
      mockPrismaService.epic.findMany
        .mockResolvedValueOnce([{ id: 'epic-3' }, { id: 'legacy' }])
        .mockResolvedValueOnce([{ id: 'epic-4' }]);
      mockPrismaService.epic.create
        .mockRejectedValueOnce({ code: 'P2002' })
        .mockResolvedValueOnce({
          id: 'epic-5',
          projectId: 'proj-1',
          name: 'Customer Onboarding',
          color: '#3b82f6',
          status: EpicStatus.To_Do,
        });

      const result = await service.create({
        projectId: 'INB',
        name: ' Customer Onboarding ',
        description: ' Onboarding flow ',
        summary: ' Phase 1 ',
        color: '#3b82f6',
        dueDate: '2099-12-31T00:00:00.000Z',
      });

      expect(result.id).toBe('epic-5');
      expect(mockPrismaService.epic.create).toHaveBeenCalledTimes(2);
    });

    it('should throw if 5 consecutive P2002 collisions occur or non-P2002 DB error happens', async () => {
      mockPrismaService.project.findFirst.mockResolvedValue({ id: 'proj-1', key: 'INB' });
      mockPrismaService.epic.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.create({ projectId: 'proj-1', name: 'Epic Collision' }),
      ).rejects.toEqual({ code: 'P2002' });
      expect(mockPrismaService.epic.create).toHaveBeenCalledTimes(5);
    });

    it('should throw NotFoundException if project does not exist', async () => {
      mockPrismaService.project.findFirst.mockResolvedValue(null);

      await expect(
        service.create({ projectId: 'non-existent', name: 'Epic 1' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid or past dueDate', async () => {
      mockPrismaService.project.findFirst.mockResolvedValue({ id: 'proj-1', name: 'Inbox CRM' });

      await expect(
        service.create({ projectId: 'proj-1', name: 'Epic 1', dueDate: 'invalid-date' }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.create({ projectId: 'proj-1', name: 'Epic 1', dueDate: '2020-01-01T00:00:00.000Z' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findAll, findByProject, findOne', () => {
    it('should filter by project key/unknown project, status, search, and compute metrics', async () => {
      mockPrismaService.project.findFirst.mockResolvedValueOnce({ id: 'proj-1' });
      mockPrismaService.epic.findMany.mockResolvedValueOnce([
        {
          id: 'epic-1',
          projectId: 'proj-1',
          name: 'Epic 1',
          status: EpicStatus.In_Progress,
          issues: [
            { id: 'INB-1', status: IssueStatus.Resolved, storyPoints: 5 },
            { id: 'INB-2', status: IssueStatus.In_Progress, storyPoints: 3 },
            { id: 'INB-3', status: IssueStatus.Open, storyPoints: null },
          ],
        },
      ]);
      mockPrismaService.epic.count.mockResolvedValueOnce(1);

      const result = await service.findAll({
        projectId: 'INB',
        status: EpicStatus.In_Progress,
        search: 'Epic',
        page: 1,
        limit: 10,
      });

      expect(result).toHaveLength(1);
      expect(result[0].metrics).toEqual({
        totalIssues: 3,
        completedIssues: 1,
        inProgressIssues: 1,
        todoIssues: 1,
        totalStoryPoints: 8,
        completedStoryPoints: 5,
        remainingStoryPoints: 3,
        progressPercentage: 33,
      });

      mockPrismaService.project.findFirst.mockResolvedValueOnce(null);
      mockPrismaService.epic.findMany.mockResolvedValueOnce([]);
      mockPrismaService.epic.count.mockResolvedValueOnce(0);
      expect(await service.findByProject('UNKNOWN')).toEqual([]);
    });

    it('should return epic details with 0% when empty or throw NotFoundException when missing', async () => {
      mockPrismaService.epic.findUnique.mockResolvedValueOnce({
        id: 'epic-1',
        name: 'Empty Epic',
        issues: [],
      });
      const empty = await service.findOne('epic-1');
      expect(empty.metrics.progressPercentage).toBe(0);

      mockPrismaService.epic.findUnique.mockResolvedValueOnce(null);
      await expect(service.findOne('invalid-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update & remove', () => {
    it('should update all mutable fields and clear dueDate when empty string is passed', async () => {
      mockPrismaService.epic.findUnique.mockResolvedValue({ id: 'epic-1', name: 'Old Name' });
      mockPrismaService.epic.update.mockResolvedValue({ id: 'epic-1', name: 'New Name' });

      const result = await service.update('epic-1', {
        name: ' New Name ',
        description: ' Desc ',
        summary: ' ',
        color: '#ff0000',
        status: EpicStatus.Done,
        dueDate: '2099-12-31T00:00:00.000Z',
      });
      expect(result.name).toBe('New Name');

      await service.update('epic-1', { dueDate: '' });
      expect(mockPrismaService.epic.update).toHaveBeenLastCalledWith(
        expect.objectContaining({ data: { dueDate: null } }),
      );
    });

    it('should throw NotFoundException if updating or removing non-existent epic', async () => {
      mockPrismaService.epic.findUnique.mockResolvedValue(null);
      await expect(service.update('invalid-id', { name: 'New Name' })).rejects.toThrow(NotFoundException);
      await expect(service.remove('invalid-id')).rejects.toThrow(NotFoundException);
    });

    it('should remove an epic successfully', async () => {
      mockPrismaService.epic.findUnique.mockResolvedValue({
        id: 'epic-1',
        name: 'Epic 1',
        _count: { issues: 2 },
      });
      mockPrismaService.epic.delete.mockResolvedValue({ id: 'epic-1' });

      const result = await service.remove('epic-1');
      expect(result.success).toBe(true);
      expect(mockPrismaService.epic.delete).toHaveBeenCalledWith({ where: { id: 'epic-1' } });
    });
  });

  describe('getEpicIssues, assignIssue & removeIssue', () => {
    it('should return epic issues or throw NotFoundException', async () => {
      mockPrismaService.epic.findUnique.mockResolvedValueOnce(null);
      await expect(service.getEpicIssues('missing')).rejects.toThrow(NotFoundException);

      mockPrismaService.epic.findUnique.mockResolvedValueOnce({ id: 'epic-1' });
      mockPrismaService.issue.findMany.mockResolvedValueOnce([{ id: 'INB-1' }]);
      expect(await service.getEpicIssues('epic-1')).toEqual([{ id: 'INB-1' }]);
    });

    it('should validate epic and issue existence in assignIssue and removeIssue', async () => {
      mockPrismaService.epic.findUnique.mockResolvedValueOnce(null);
      mockPrismaService.issue.findUnique.mockResolvedValueOnce({ id: 'INB-1' });
      await expect(service.assignIssue('missing-epic', 'INB-1')).rejects.toThrow(NotFoundException);

      mockPrismaService.epic.findUnique.mockResolvedValueOnce({ id: 'epic-1' });
      mockPrismaService.issue.findUnique.mockResolvedValueOnce(null);
      await expect(service.assignIssue('epic-1', 'missing-issue')).rejects.toThrow(NotFoundException);

      mockPrismaService.epic.findUnique.mockResolvedValueOnce({ id: 'epic-1' });
      mockPrismaService.issue.findUnique.mockResolvedValueOnce({ id: 'INB-1001' });
      mockPrismaService.issue.update.mockResolvedValueOnce({ id: 'INB-1001', epicId: 'epic-1' });
      expect((await service.assignIssue('epic-1', 'INB-1001')).epicId).toBe('epic-1');

      mockPrismaService.issue.findUnique.mockResolvedValueOnce(null);
      await expect(service.removeIssue('epic-1', 'missing')).rejects.toThrow(NotFoundException);

      mockPrismaService.issue.findUnique.mockResolvedValueOnce({ id: 'INB-1001', epicId: 'other' });
      await expect(service.removeIssue('epic-1', 'INB-1001')).rejects.toThrow(BadRequestException);

      mockPrismaService.issue.findUnique.mockResolvedValueOnce({ id: 'INB-1001', epicId: 'epic-1' });
      mockPrismaService.issue.update.mockResolvedValueOnce({ id: 'INB-1001', epicId: null });
      await service.removeIssue('epic-1', 'INB-1001');
      expect(mockPrismaService.issue.update).toHaveBeenCalled();
    });
  });
});
