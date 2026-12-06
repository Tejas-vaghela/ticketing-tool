const vi = jest;
import { KanbanService, KANBAN_COLUMNS } from './kanban.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { IssueStatus, Priority, SupportLevel } from '@prisma/client';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('KanbanService', () => {
  let service: KanbanService;
  let prisma: any;

  const existingIssue = {
    id: 'INB-1001',
    projectId: 'proj-1',
    title: 'Kanban Issue',
    status: IssueStatus.Open,
    priority: Priority.High,
    supportLevel: SupportLevel.L1,
    responseSLAHours: 2.0,
    resolutionSLAHours: 8.0,
    firstRespondedAt: null,
    resolvedAt: null,
    reporterId: 'user-1',
    assigneeId: 'user-2',
  };

  beforeEach(() => {
    prisma = {
      issue: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      project: {
        findFirst: vi.fn(),
      },
      user: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
      sprint: {
        findUnique: vi.fn(),
      },
      activityEvent: {
        create: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(prisma)),
    };

    service = new KanbanService(prisma as unknown as PrismaService);
    vi.clearAllMocks();
  });

  describe('getColumns', () => {
    it('should return predefined workflow columns matching Kanban requirements', () => {
      const columns = service.getColumns();
      expect(columns).toEqual(KANBAN_COLUMNS);
      expect(columns.map((c) => c.id)).toEqual([
        'To Do',
        'In Progress',
        'In Review',
        'Testing',
        'Blocked',
        'Resolved',
        'Closed',
      ]);
    });
  });

  describe('getBoard', () => {
    it('should group all statuses into corresponding Kanban columns and fallback unknown statuses to To Do', async () => {
      const mockIssues = [
        { id: 'INB-1', status: IssueStatus.Open },
        { id: 'INB-2', status: IssueStatus.To_Do },
        { id: 'INB-3', status: IssueStatus.In_Progress },
        { id: 'INB-4', status: IssueStatus.In_Review },
        { id: 'INB-5', status: IssueStatus.Testing },
        { id: 'INB-6', status: IssueStatus.Blocked },
        { id: 'INB-7', status: IssueStatus.Resolved },
        { id: 'INB-8', status: IssueStatus.Closed },
        { id: 'INB-9', status: 'CUSTOM' as any },
      ];
      prisma.issue.findMany.mockResolvedValue(mockIssues);
      prisma.issue.count.mockResolvedValue(mockIssues.length);

      const board = await service.getBoard({});

      expect(board.totalCount).toBe(9);
      expect(board.groupedIssues['To Do']).toHaveLength(3);
      expect(board.groupedIssues['In Progress']).toHaveLength(1);
      expect(board.groupedIssues['In Review']).toHaveLength(1);
      expect(board.groupedIssues['Testing']).toHaveLength(1);
      expect(board.groupedIssues['Blocked']).toHaveLength(1);
      expect(board.groupedIssues['Resolved']).toHaveLength(1);
      expect(board.groupedIssues['Closed']).toHaveLength(1);
    });

    it('should apply sprint, tier, assignee, status, and priority filters', async () => {
      prisma.issue.findMany.mockResolvedValue([]);
      prisma.issue.count.mockResolvedValue(0);
      prisma.project.findFirst.mockResolvedValue(null);

      await service.getBoard({
        project: 'UNKNOWN',
        sprint: 'sprint-1',
        supportTier: 'L3',
        assignee: 'unassigned',
        status: IssueStatus.Blocked,
        priority: Priority.Highest,
      });

      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            projectId: 'UNKNOWN',
            sprintId: 'sprint-1',
            supportLevel: SupportLevel.L3,
            assigneeId: null,
            status: IssueStatus.Blocked,
            priority: Priority.Highest,
          }),
        }),
      );

      await service.getBoard({ assignee: 'user-55' });
      expect(prisma.issue.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ assigneeId: 'user-55' }),
        }),
      );
    });
  });

  describe('getIssue & updateStatus', () => {
    it('should throw NotFoundException when issue does not exist', async () => {
      prisma.issue.findUnique.mockResolvedValue(null);
      await expect(service.getIssue('missing')).rejects.toThrow(NotFoundException);
    });

    it('should set firstRespondedAt, resolvedAt, and clear resolvedAt on reopen', async () => {
      prisma.issue.findUnique.mockResolvedValueOnce({ ...existingIssue });
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'user-1' });
      prisma.issue.update.mockImplementationOnce(async ({ data }: any) => ({ ...existingIssue, ...data }));

      const res = await service.updateStatus('INB-1001', { status: 'Resolved' as any }, 'user-1');
      expect(res.status).toBe(IssueStatus.Resolved);
      expect(res.firstRespondedAt).toBeInstanceOf(Date);
      expect(res.resolvedAt).toBeInstanceOf(Date);

      prisma.issue.findUnique.mockResolvedValueOnce({
        ...existingIssue,
        status: IssueStatus.Resolved,
        firstRespondedAt: new Date(),
        resolvedAt: new Date(),
      });
      prisma.user.findUnique.mockResolvedValueOnce(null);
      prisma.user.findFirst.mockResolvedValueOnce({ id: 'any-user' });
      prisma.activityEvent.create.mockRejectedValueOnce(new Error('Activity error'));
      prisma.issue.update.mockImplementationOnce(async ({ data }: any) => ({ ...existingIssue, ...data }));

      const reopened = await service.updateStatus('INB-1001', { status: 'To Do' as any });
      expect(reopened.resolvedAt).toBeNull();
    });

    it('should reject invalid status with BadRequestException', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...existingIssue });

      await expect(
        service.updateStatus('INB-1001', { status: 'INVALID_STATUS' as any }, 'user-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('moveIssue', () => {
    it('should reject invalid destination status', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...existingIssue });
      await expect(
        service.moveIssue('INB-1001', { status: 'BOGUS' as any }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should move issue to target status and connect or disconnect sprint cleanly', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...existingIssue });
      prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-2' });
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
      prisma.issue.update.mockResolvedValue({ ...existingIssue, status: IssueStatus.In_Progress });

      await service.moveIssue(
        'INB-1001',
        { status: 'In Progress' as any, targetSprintId: 'sprint-2' },
        'user-1',
      );
      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: IssueStatus.In_Progress,
            firstRespondedAt: expect.any(Date),
            sprint: { connect: { id: 'sprint-2' } },
          }),
        }),
      );

      prisma.issue.findUnique.mockResolvedValue({
        ...existingIssue,
        status: IssueStatus.Resolved,
        resolvedAt: new Date(),
      });
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.activityEvent.create.mockRejectedValueOnce(new Error('ignore'));
      await service.moveIssue('INB-1001', { status: 'Closed' as any, targetSprintId: 'backlog' });
      expect(prisma.issue.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: IssueStatus.Closed,
            resolvedAt: expect.any(Date),
            sprint: { disconnect: true },
          }),
        }),
      );
    });
  });
});
