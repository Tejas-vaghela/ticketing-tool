const vi = jest;
import { Test, TestingModule } from '@nestjs/testing';
import { SprintsService } from './sprints.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { SprintStatus, IssueStatus, Prisma } from '@prisma/client';

describe('SprintsService', () => {
  let service: SprintsService;

  const mockPrismaService = {
    project: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    sprint: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    issue: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
    activityEvent: {
      create: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockPrismaService.sprint.findMany.mockResolvedValue([]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SprintsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<SprintsService>(SprintsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a sprint successfully and log activity when userId is provided', async () => {
      mockPrismaService.project.findFirst.mockResolvedValue({ id: 'proj-1', name: 'Inbox CRM' });
      mockPrismaService.sprint.findMany.mockResolvedValue([{ id: 'sprint-4' }, { id: 'custom' }]);
      mockPrismaService.sprint.create.mockResolvedValue({
        id: 'sprint-5',
        projectId: 'proj-1',
        name: 'Sprint 5',
        startDate: new Date('2026-11-01'),
        endDate: new Date('2026-11-15'),
        status: SprintStatus.planned,
      });
      mockPrismaService.user.findUnique.mockResolvedValue({ id: 'user-1' });
      mockPrismaService.activityEvent.create.mockResolvedValue({});

      const result = await service.create(
        {
          projectId: 'proj-1',
          name: ' Sprint 5 ',
          goal: ' Release goal ',
          startDate: '2026-11-01T00:00:00.000Z',
          endDate: '2026-11-15T00:00:00.000Z',
        },
        'user-1',
      );

      expect(result.id).toBe('sprint-5');
      expect(mockPrismaService.sprint.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ id: 'sprint-5', name: 'Sprint 5', goal: 'Release goal' }),
        }),
      );
      expect(mockPrismaService.activityEvent.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException if project does not exist', async () => {
      mockPrismaService.project.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          projectId: 'nonexistent',
          name: 'Sprint 1',
          startDate: '2026-11-01T00:00:00.000Z',
          endDate: '2026-11-15T00:00:00.000Z',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should reject invalid dates, endDate <= startDate, and duplicate active sprint on create', async () => {
      mockPrismaService.project.findFirst.mockResolvedValue({ id: 'proj-1', name: 'Inbox CRM' });

      await expect(
        service.create({
          projectId: 'proj-1',
          name: 'Bad Date',
          startDate: 'not-a-date',
          endDate: '2026-11-15T00:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.create({
          projectId: 'proj-1',
          name: 'Sprint 1',
          startDate: '2026-11-15T00:00:00.000Z',
          endDate: '2026-11-01T00:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);

      mockPrismaService.sprint.findFirst.mockResolvedValue({ id: 's-act', name: 'Existing Active' });
      await expect(
        service.create({
          projectId: 'proj-1',
          name: 'Sprint 2',
          startDate: '2026-11-01T00:00:00.000Z',
          endDate: '2026-11-15T00:00:00.000Z',
          status: SprintStatus.active,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should retry on P2002 collision and throw ConflictException if all 5 attempts collide', async () => {
      mockPrismaService.project.findFirst.mockResolvedValue({ id: 'proj-1', name: 'Inbox CRM' });
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '6.19.3',
      });
      mockPrismaService.sprint.create.mockRejectedValue(p2002);

      await expect(
        service.create({
          projectId: 'proj-1',
          name: 'Collision Sprint',
          startDate: '2026-11-01T00:00:00.000Z',
          endDate: '2026-11-15T00:00:00.000Z',
        }),
      ).rejects.toThrow(ConflictException);
      expect(mockPrismaService.sprint.create).toHaveBeenCalledTimes(5);
    });
  });

  describe('findAll, findOne, findByProject, getSprintIssues, getSprintProgress', () => {
    it('should filter by project key/status and compute story-point & issue-count progress metrics', async () => {
      mockPrismaService.project.findFirst.mockResolvedValue({ id: 'proj-1', key: 'INB' });
      mockPrismaService.sprint.findMany.mockResolvedValue([
        {
          id: 'sprint-1',
          projectId: 'proj-1',
          name: 'Sprint 1',
          startDate: new Date(),
          endDate: new Date(),
          status: SprintStatus.active,
          goal: null,
          completedDate: null,
          createdAt: new Date(),
          project: { id: 'proj-1', key: 'INB', name: 'Inbox' },
          _count: { issues: 2 },
          issues: [
            { id: 'INB-1', status: IssueStatus.Resolved, storyPoints: 5 },
            { id: 'INB-2', status: IssueStatus.Open, storyPoints: 5 },
          ],
        },
        {
          id: 'sprint-2',
          projectId: 'proj-1',
          name: 'Sprint 2 (no SP)',
          startDate: new Date(),
          endDate: new Date(),
          status: SprintStatus.planned,
          goal: null,
          completedDate: null,
          createdAt: new Date(),
          project: { id: 'proj-1', key: 'INB', name: 'Inbox' },
          _count: { issues: 2 },
          issues: [
            { id: 'INB-3', status: IssueStatus.Closed, storyPoints: null },
            { id: 'INB-4', status: IssueStatus.In_Progress, storyPoints: null },
          ],
        },
      ]);

      const res = await service.findByProject('INB');
      expect(res).toHaveLength(2);
      expect(res[0].progressPercentage).toBe(50);
      expect(res[1].progressPercentage).toBe(50);

      await service.findAll({ projectId: 'ALL', status: SprintStatus.active });
      expect(mockPrismaService.sprint.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: { status: SprintStatus.active },
        }),
      );
    });

    it('should return single sprint with metrics or throw NotFoundException', async () => {
      mockPrismaService.sprint.findUnique.mockResolvedValueOnce(null);
      await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 'sprint-1',
        issues: [{ id: 'INB-1', status: IssueStatus.Closed, storyPoints: 3 }],
      });
      const sprint = await service.findOne('sprint-1');
      expect(sprint.progressPercentage).toBe(100);
    });

    it('should get sprint issues (rejecting missing or completed sprint) and get sprint progress', async () => {
      mockPrismaService.sprint.findUnique.mockResolvedValueOnce(null);
      await expect(service.getSprintIssues('missing')).rejects.toThrow(NotFoundException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 's-done',
        status: SprintStatus.completed,
      });
      await expect(service.getSprintIssues('s-done')).rejects.toThrow(BadRequestException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 's-act',
        status: SprintStatus.active,
      });
      mockPrismaService.issue.findMany.mockResolvedValueOnce([{ id: 'INB-1' }]);
      expect(await service.getSprintIssues('s-act')).toEqual([{ id: 'INB-1' }]);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce(null);
      await expect(service.getSprintProgress('missing')).rejects.toThrow(NotFoundException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 's-act',
        issues: [],
      });
      expect((await service.getSprintProgress('s-act')).progressPercentage).toBe(0);
    });
  });

  describe('start & update', () => {
    it('should handle start() for missing, already active, completed, conflicting active, and valid sprints', async () => {
      mockPrismaService.sprint.findUnique.mockResolvedValueOnce(null);
      await expect(service.start('missing')).rejects.toThrow(NotFoundException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 's1',
        status: SprintStatus.active,
      });
      expect((await service.start('s1')).status).toBe(SprintStatus.active);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 's1',
        status: SprintStatus.completed,
      });
      await expect(service.start('s1')).rejects.toThrow(BadRequestException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 'sprint-2',
        projectId: 'proj-1',
        name: 'Sprint 2',
        status: SprintStatus.planned,
      });
      mockPrismaService.sprint.findFirst.mockResolvedValueOnce({
        id: 'sprint-1',
        name: 'Sprint 1',
        status: SprintStatus.active,
      });
      await expect(service.start('sprint-2')).rejects.toThrow(ConflictException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 'sprint-2',
        projectId: 'proj-1',
        name: 'Sprint 2',
        status: SprintStatus.planned,
      });
      mockPrismaService.sprint.findFirst.mockResolvedValueOnce(null);
      mockPrismaService.sprint.update.mockResolvedValueOnce({
        id: 'sprint-2',
        status: SprintStatus.active,
      });
      mockPrismaService.user.findUnique.mockResolvedValueOnce({ id: 'u1' });
      const started = await service.start('sprint-2', 'u1');
      expect(started.status).toBe(SprintStatus.active);
    });

    it('should handle update() validation, active-sprint conflict, and successful update', async () => {
      mockPrismaService.sprint.findUnique.mockResolvedValueOnce(null);
      await expect(service.update('missing', { name: 'X' })).rejects.toThrow(NotFoundException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 'sprint-done',
        projectId: 'proj-1',
        status: SprintStatus.completed,
      });
      await expect(service.update('sprint-done', { name: 'Mutated' })).rejects.toThrow(
        BadRequestException,
      );

      const plannedSprint = {
        id: 's1',
        projectId: 'proj-1',
        name: 'Sprint 1',
        startDate: new Date('2026-11-01'),
        endDate: new Date('2026-11-15'),
        status: SprintStatus.planned,
        completedDate: null,
      };

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce(plannedSprint);
      await expect(
        service.update('s1', { startDate: '2026-11-20T00:00:00.000Z' }),
      ).rejects.toThrow(BadRequestException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce(plannedSprint);
      mockPrismaService.sprint.findFirst.mockResolvedValueOnce({ id: 'other', name: 'Active' });
      await expect(
        service.update('s1', { status: SprintStatus.active }),
      ).rejects.toThrow(ConflictException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce(plannedSprint);
      mockPrismaService.sprint.findFirst.mockResolvedValueOnce(null);
      mockPrismaService.sprint.update.mockResolvedValueOnce({
        ...plannedSprint,
        name: 'Renamed',
        status: SprintStatus.completed,
      });
      mockPrismaService.user.findUnique.mockResolvedValueOnce({ id: 'u1' });

      const updated = await service.update(
        's1',
        {
          name: ' Renamed ',
          goal: '',
          startDate: '2026-11-02T00:00:00.000Z',
          endDate: '2026-11-20T00:00:00.000Z',
          status: SprintStatus.completed,
        },
        'u1',
      );
      expect(updated.name).toBe('Renamed');
    });
  });

  describe('complete & remove', () => {
    it('should reject missing sprint, non-active sprint, missing target sprint, and cross-project target sprint', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) =>
        cb({
          sprint: {
            findUnique: vi.fn().mockResolvedValue(null),
          },
        }),
      );
      await expect(service.complete('missing', {})).rejects.toThrow(NotFoundException);

      mockPrismaService.$transaction.mockImplementation(async (cb: any) =>
        cb({
          sprint: {
            findUnique: vi.fn().mockResolvedValue({ id: 's1', status: SprintStatus.planned }),
          },
        }),
      );
      await expect(service.complete('s1', {})).rejects.toThrow(BadRequestException);

      mockPrismaService.$transaction.mockImplementation(async (cb: any) =>
        cb({
          sprint: {
            findUnique: vi
              .fn()
              .mockResolvedValueOnce({ id: 's1', projectId: 'proj-1', status: SprintStatus.active })
              .mockResolvedValueOnce(null),
          },
        }),
      );
      await expect(service.complete('s1', { targetSprintId: 'bad-target' })).rejects.toThrow(
        NotFoundException,
      );

      mockPrismaService.$transaction.mockImplementation(async (cb: any) =>
        cb({
          sprint: {
            findUnique: vi
              .fn()
              .mockResolvedValueOnce({ id: 's1', projectId: 'proj-1', status: SprintStatus.active })
              .mockResolvedValueOnce({ id: 's2', projectId: 'proj-2', name: 'Other' }),
          },
        }),
      );
      await expect(service.complete('s1', { targetSprintId: 's2' })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should complete active sprint and rollover unresolved issues to target sprint or backlog', async () => {
      const mockTx = {
        sprint: {
          findUnique: vi.fn().mockImplementation(({ where }: any) => {
            if (where.id === 'sprint-1') {
              return { id: 'sprint-1', projectId: 'proj-1', name: 'Sprint 1', status: SprintStatus.active };
            }
            if (where.id === 'sprint-2') {
              return { id: 'sprint-2', projectId: 'proj-1', name: 'Sprint 2', status: SprintStatus.planned };
            }
            return null;
          }),
          update: vi.fn().mockResolvedValue({ id: 'sprint-1', status: SprintStatus.completed }),
        },
        issue: {
          findMany: vi.fn().mockResolvedValue([{ id: 'INB-101' }, { id: 'INB-102' }]),
          updateMany: vi.fn().mockResolvedValue({ count: 2 }),
          count: vi.fn().mockResolvedValue(3),
        },
        activityEvent: {
          create: vi.fn().mockResolvedValue({}),
        },
      };

      mockPrismaService.$transaction.mockImplementation(async (cb: any) => cb(mockTx));

      const result = await service.complete('sprint-1', { targetSprintId: 'sprint-2' }, 'user-1');
      expect(result.sprint.status).toBe(SprintStatus.completed);
      expect(result.rolledOverIssuesCount).toBe(2);
      expect(result.targetSprintId).toBe('sprint-2');
    });

    it('should throw NotFoundException when removing missing sprint and log activity when present', async () => {
      mockPrismaService.sprint.findUnique.mockResolvedValueOnce(null);
      await expect(service.remove('missing')).rejects.toThrow(NotFoundException);

      mockPrismaService.sprint.findUnique.mockResolvedValueOnce({
        id: 'sprint-1',
        name: 'Sprint 1',
        projectId: 'proj-1',
        _count: { issues: 4 },
      });
      mockPrismaService.sprint.delete.mockResolvedValueOnce({});
      mockPrismaService.user.findUnique.mockResolvedValueOnce({ id: 'u1' });

      const result = await service.remove('sprint-1', 'u1');
      expect(result.success).toBe(true);
      expect(result.unassignedIssuesCount).toBe(4);
    });
  });
});
