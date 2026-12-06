const vi = jest;
import { IssuesService } from './issues.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { IssueStatus, IssueType, NotificationType, Priority, SupportLevel } from '@prisma/client';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

describe('IssuesService', () => {
  let service: IssuesService;
  let prisma: any;
  let notificationsService: any;
  let attachmentsService: any;

  const baseIssue = {
    id: 'INB-1001',
    projectId: 'proj-1',
    title: 'Fix payment timeout',
    description: 'Timeout on checkout',
    status: IssueStatus.Open,
    type: IssueType.Bug,
    priority: Priority.High,
    supportLevel: SupportLevel.L1,
    responseSLAHours: 2.0,
    resolutionSLAHours: 8.0,
    firstRespondedAt: null,
    resolvedAt: null,
    reporterId: 'user-1',
    assigneeId: 'user-2',
    sprintId: null,
    epicId: null,
  };

  beforeEach(() => {
    prisma = {
      issue: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
      project: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
      user: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
      sprint: {
        findUnique: vi.fn(),
      },
      epic: {
        findUnique: vi.fn(),
      },
      comment: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      attachment: {
        findMany: vi.fn(),
      },
      activityEvent: {
        create: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(prisma)),
    };

    notificationsService = {
      createNotification: vi.fn().mockResolvedValue({ id: 'notif-1' }),
      getUserNotifications: vi.fn().mockResolvedValue([]),
      getUnreadCount: vi.fn().mockResolvedValue(0),
    };

    attachmentsService = {
      deleteFilesForIssue: vi.fn().mockResolvedValue(undefined),
    };

    service = new IssuesService(
      prisma as unknown as PrismaService,
      notificationsService as any,
      attachmentsService as any,
    );
    vi.clearAllMocks();
  });

  describe('create', () => {
    it('should create issue by project key, compute sequential ID and SLA hours, and notify assignee', async () => {
      prisma.project.findUnique
        .mockResolvedValueOnce(null) // by id
        .mockResolvedValueOnce({ id: 'proj-1', key: 'INB' }); // by key
      prisma.issue.findMany.mockResolvedValue([{ id: 'INB-1004' }, { id: 'OTHER-9999' }, { id: 'INB-abc' }]);
      prisma.user.findUnique.mockResolvedValue({ id: 'user-2' });
      prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-1' });
      prisma.epic.findUnique.mockResolvedValue({ id: 'epic-1' });
      prisma.issue.create.mockImplementation(async ({ data }: any) => ({ ...data }));

      const res = await service.create(
        {
          projectId: 'INB',
          title: 'Checkout crash',
          type: IssueType.Bug,
          priority: Priority.Highest,
          supportLevel: SupportLevel.L1,
          assigneeId: 'user-2',
          sprintId: 'sprint-1',
          epicId: 'epic-1',
          dueDate: '2026-12-31T00:00:00.000Z',
          estimatedTime: '6h',
          storyPoints: 5,
          labels: ['payments'],
          status: 'In Progress' as any,
        },
        'reporter-1',
      );

      expect(res.id).toBe('INB-1005');
      expect(res.responseSLAHours).toBe(1.0);
      expect(res.resolutionSLAHours).toBe(4.0);
      expect(res.status).toBe(IssueStatus.In_Progress);
      expect(prisma.activityEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'created', issueId: 'INB-1005' }),
        }),
      );
      expect(notificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-2',
          type: NotificationType.assignment,
        }),
      );
    });

    it('should map all Priority SLA tiers and handle unassigned/backlog/missing optional FKs', async () => {
      const tiers: Array<[Priority, number, number]> = [
        [Priority.High, 2.0, 8.0],
        [Priority.Medium, 4.0, 24.0],
        [Priority.Low, 8.0, 48.0],
        [Priority.Lowest, 24.0, 72.0],
        ['Unknown' as any, 4.0, 24.0],
      ];

      for (const [priority, respSla, resSla] of tiers) {
        prisma.project.findUnique.mockResolvedValueOnce({ id: 'proj-1', key: 'INB' });
        prisma.issue.findMany.mockResolvedValueOnce([]);
        prisma.issue.create.mockImplementationOnce(async ({ data }: any) => ({ ...data }));

        const created = await service.create(
          {
            projectId: 'proj-1',
            title: `Issue ${priority}`,
            type: IssueType.Task,
            priority,
            supportLevel: SupportLevel.L1,
            assigneeId: 'unassigned',
            sprintId: 'backlog',
          },
          'reporter-1',
        );

        expect(created.id).toBe('INB-1001');
        expect(created.responseSLAHours).toBe(respSla);
        expect(created.resolutionSLAHours).toBe(resSla);
        expect(created.assigneeId).toBeNull();
        expect(created.sprintId).toBeNull();
      }
    });

    it('should throw NotFoundException if project does not exist', async () => {
      prisma.project.findUnique.mockResolvedValue(null);

      await expect(
        service.create(
          {
            projectId: 'missing-proj',
            title: 'Test',
            type: IssueType.Bug,
            priority: Priority.Medium,
            supportLevel: SupportLevel.L1,
          },
          'user-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll filters', () => {
    it('should filter by search keyword (q or search)', async () => {
      prisma.issue.findMany.mockResolvedValue([]);
      prisma.issue.count.mockResolvedValue(0);

      await service.findAll({ search: 'payment' });

      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { id: { contains: 'payment', mode: 'insensitive' } },
              { title: { contains: 'payment', mode: 'insensitive' } },
              { description: { contains: 'payment', mode: 'insensitive' } },
              { labels: { has: 'payment' } },
            ],
          }),
        }),
      );
    });

    it('should filter by project key or id and ignore "ALL"', async () => {
      prisma.issue.findMany.mockResolvedValue([]);
      prisma.issue.count.mockResolvedValue(0);
      prisma.project.findFirst.mockResolvedValue({ id: 'proj-1', key: 'INB' });

      await service.findAll({ project: 'INB' });
      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ projectId: 'proj-1' }),
        }),
      );

      prisma.issue.findMany.mockClear();
      await service.findAll({ project: 'ALL' });
      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({ projectId: expect.anything() }),
        }),
      );
    });

    it('should filter by sprint and handle BACKLOG', async () => {
      prisma.issue.findMany.mockResolvedValue([]);
      prisma.issue.count.mockResolvedValue(0);

      await service.findAll({ sprint: 'BACKLOG' });
      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ sprintId: null }),
        }),
      );

      prisma.issue.findMany.mockClear();
      await service.findAll({ sprintId: 'sprint-1' });
      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ sprintId: 'sprint-1' }),
        }),
      );
    });

    it('should filter by support tier, status, priority, and isEscalated', async () => {
      prisma.issue.findMany.mockResolvedValue([]);
      prisma.issue.count.mockResolvedValue(0);

      await service.findAll({
        supportTier: 'L2',
        status: 'Blocked' as any,
        priority: Priority.High,
        isEscalated: true,
        page: 2,
        limit: 10,
      });

      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
          where: expect.objectContaining({
            supportLevel: SupportLevel.L2,
            status: IssueStatus.Blocked,
            priority: Priority.High,
            isEscalated: true,
          }),
        }),
      );
    });

    it('should filter by assigned member (user ID, unassigned, ME) and ignore "ALL"', async () => {
      prisma.issue.findMany.mockResolvedValue([]);
      prisma.issue.count.mockResolvedValue(0);

      await service.findAll({ assignee: 'ME' }, 'current-user-123');
      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ assigneeId: 'current-user-123' }),
        }),
      );

      prisma.issue.findMany.mockClear();
      await service.findAll({ assignee: 'unassigned' });
      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ assigneeId: null }),
        }),
      );

      prisma.issue.findMany.mockClear();
      await service.findAll({ assignee: 'user-456' });
      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ assigneeId: 'user-456' }),
        }),
      );
    });
  });

  describe('findOne & update', () => {
    it('should throw NotFoundException when issue does not exist', async () => {
      prisma.issue.findUnique.mockResolvedValue(null);
      await expect(service.findOne('INB-9999')).rejects.toThrow(NotFoundException);
    });

    it('should update mutable fields, recalculate priority SLA, handle relations, and notify new assignee', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...baseIssue, resolvedAt: new Date() });
      prisma.user.findUnique.mockResolvedValue({ id: 'user-9' });
      prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-2' });
      prisma.epic.findUnique.mockResolvedValue({ id: 'epic-2' });
      prisma.issue.update.mockImplementation(async ({ data }: any) => ({
        ...baseIssue,
        ...data,
        id: 'INB-1001',
        title: 'Updated title',
      }));

      const updated = await service.update(
        'INB-1001',
        {
          title: 'Updated title',
          description: 'New desc',
          type: IssueType.Task,
          supportLevel: SupportLevel.L2,
          labels: ['api'],
          storyPoints: 8,
          estimatedTime: '10h',
          remainingTime: '4h',
          priority: Priority.Highest,
          status: IssueStatus.In_Progress,
          dueDate: '2026-12-20T00:00:00.000Z',
          assigneeId: 'user-9',
          sprintId: 'sprint-2',
          epicId: 'epic-2',
        },
        'editor-1',
      );

      expect(updated.title).toBe('Updated title');
      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            responseSLAHours: 1.0,
            resolutionSLAHours: 4.0,
            firstRespondedAt: expect.any(Date),
            resolvedAt: null,
            assignee: { connect: { id: 'user-9' } },
            sprint: { connect: { id: 'sprint-2' } },
            epic: { connect: { id: 'epic-2' } },
          }),
        }),
      );
      expect(notificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-9',
          title: 'Ticket Reassigned',
        }),
      );
    });

    it('should disconnect relations when cleared and throw BadRequestException for invalid status in update', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...baseIssue });
      await expect(
        service.update('INB-1001', { status: 'invalid-stat' as any }, 'editor-1'),
      ).rejects.toThrow(BadRequestException);

      prisma.issue.findUnique.mockResolvedValue({ ...baseIssue });
      prisma.issue.update.mockResolvedValue({ ...baseIssue, status: IssueStatus.Resolved });

      await service.update(
        'INB-1001',
        {
          status: IssueStatus.Resolved,
          dueDate: null as any,
          assigneeId: 'unassigned',
          sprintId: 'backlog',
          epicId: '' as any,
        },
        'editor-1',
      );

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            resolvedAt: expect.any(Date),
            dueDate: null,
            assignee: { disconnect: true },
            sprint: { disconnect: true },
            epic: { disconnect: true },
          }),
        }),
      );
    });
  });

  describe('updateStatus', () => {
    it('should save status from board label, set firstRespondedAt, and record activity without altering SLA', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...baseIssue });
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
      prisma.issue.update.mockImplementation(async ({ data }: any) => ({ ...baseIssue, ...data }));

      const result = await service.updateStatus('INB-1001', { status: 'In Progress' as any }, 'user-1');

      expect(result.status).toBe(IssueStatus.In_Progress);
      expect(result.responseSLAHours).toBe(2.0);
      expect(result.resolutionSLAHours).toBe(8.0);
      expect(prisma.activityEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ action: 'status_changed', userId: 'user-1' }),
      });
    });

    it('should clear resolvedAt on reopen, fallback to any user for activity, and swallow notification errors', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      prisma.issue.findUnique.mockResolvedValue({
        ...baseIssue,
        status: IssueStatus.Resolved,
        resolvedAt: new Date(),
        reporterId: 'missing-reporter',
      });
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findFirst.mockResolvedValue({ id: 'fallback-user' });
      prisma.activityEvent.create.mockRejectedValue(new Error('Activity schema diff'));
      notificationsService.createNotification.mockRejectedValue(new Error('Notif down'));
      prisma.issue.update.mockImplementation(async ({ data }: any) => ({ ...baseIssue, ...data }));

      const result = await service.updateStatus('INB-1001', { status: IssueStatus.Open });

      expect(result.resolvedAt).toBeNull();
      expect(warnSpy).toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it('should throw BadRequestException if given an invalid status', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...baseIssue });
      await expect(
        service.updateStatus('INB-1001', { status: 'non_existent_status' as any }, 'user-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('escalate', () => {
    it('should reject lateral or backward escalation', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...baseIssue, supportLevel: SupportLevel.L2 });

      await expect(
        service.escalate('INB-1001', { toLevel: SupportLevel.L2, reason: 'Same level' }, 'user-1'),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.escalate('INB-1001', { toLevel: SupportLevel.L1, reason: 'Downgrade' }, 'user-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should escalate L1 -> L2 atomically with escalation record, internal comment, activity, and notification', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...baseIssue, supportLevel: SupportLevel.L1 });
      prisma.user.findUnique.mockResolvedValue({ id: 'l2-eng' });
      prisma.escalationRecord = {
        create: vi.fn().mockResolvedValue({ id: 'esc-1', fromLevel: SupportLevel.L1, toLevel: SupportLevel.L2 }),
      };
      prisma.comment.create.mockResolvedValue({ id: 'comm-esc' });
      prisma.activityEvent.create.mockResolvedValue({});
      prisma.issue.update.mockResolvedValue({
        ...baseIssue,
        supportLevel: SupportLevel.L2,
        isEscalated: true,
        assigneeId: 'l2-eng',
      });

      const res = await service.escalate(
        'INB-1001',
        { toLevel: SupportLevel.L2, reason: 'Needs kernel debug', assignedToUserId: 'l2-eng' },
        'agent-1',
      );

      expect(res.supportLevel).toBe(SupportLevel.L2);
      expect(res.escalationRecord.id).toBe('esc-1');
      expect(prisma.comment.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ type: 'internal' }) }),
      );
      expect(notificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'l2-eng',
          type: NotificationType.escalation,
        }),
      );
    });
  });

  describe('comments & remove', () => {
    it('should add and list comments cleanly', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...baseIssue });
      prisma.comment.create.mockResolvedValue({
        id: 'c1',
        content: 'Checking logs',
        author: { id: 'user-1', name: 'Alice' },
      });
      prisma.comment.findMany.mockResolvedValue([{ id: 'c1', content: 'Checking logs' }]);

      const created = await service.addComment('INB-1001', { content: 'Checking logs' } as any, 'user-1');
      expect(created.id).toBe('c1');
      expect(notificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-2', type: NotificationType.comment }),
      );

      const list = await service.listComments('INB-1001');
      expect(list).toHaveLength(1);
    });

    it('should enforce author/Admin/PM permissions on editComment and deleteComment', async () => {
      prisma.comment.findUnique.mockResolvedValueOnce(null);
      await expect(service.editComment('c-missing', 'x', 'u1')).rejects.toThrow(NotFoundException);

      prisma.comment.findUnique.mockResolvedValueOnce({ id: 'c1', authorId: 'owner-1' });
      await expect(service.editComment('c1', 'x', 'other-user', 'Developer')).rejects.toThrow(
        ForbiddenException,
      );

      prisma.comment.findUnique.mockResolvedValueOnce({ id: 'c1', authorId: 'owner-1' });
      prisma.comment.update.mockResolvedValueOnce({ id: 'c1', content: 'Edited' });
      const edited = await service.editComment('c1', 'Edited', 'admin-1', 'Admin');
      expect(edited.content).toBe('Edited');

      prisma.comment.findUnique.mockResolvedValueOnce(null);
      await expect(service.deleteComment('c-missing', 'u1')).rejects.toThrow(NotFoundException);

      prisma.comment.findUnique.mockResolvedValueOnce({ id: 'c1', authorId: 'owner-1' });
      await expect(service.deleteComment('c1', 'other-user', 'QA')).rejects.toThrow(
        ForbiddenException,
      );

      prisma.comment.findUnique.mockResolvedValueOnce({ id: 'c1', authorId: 'owner-1' });
      prisma.comment.delete.mockResolvedValueOnce({});
      const deleted = await service.deleteComment('c1', 'owner-1', 'Developer');
      expect(deleted.success).toBe(true);
    });

    it('should cleanup attachments before deleting an issue in remove()', async () => {
      prisma.issue.findUnique.mockResolvedValue({ ...baseIssue });
      prisma.attachment.findMany.mockResolvedValue([{ id: 'att-1', filename: 'log.txt' }]);
      prisma.issue.delete.mockResolvedValue({ id: 'INB-1001' });

      const res = await service.remove('INB-1001');

      expect(attachmentsService.deleteFilesForIssue).toHaveBeenCalledWith([
        { id: 'att-1', filename: 'log.txt' },
      ]);
      expect(prisma.issue.delete).toHaveBeenCalledWith({ where: { id: 'INB-1001' } });
      expect(res.success).toBe(true);
    });
  });
});
