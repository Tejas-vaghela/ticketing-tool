const vi = jest;
import { Test, TestingModule } from '@nestjs/testing';
import { IssuesController } from './issues.controller.js';
import { IssuesService } from './issues.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { IssueStatus, Priority, SupportLevel, IssueType, UserRole } from '@prisma/client';

describe('IssuesController', () => {
  let controller: IssuesController;
  let service: IssuesService;

  const mockIssuesService = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
    escalate: vi.fn(),
    remove: vi.fn(),
    listComments: vi.fn(),
    addComment: vi.fn(),
    editComment: vi.fn(),
    deleteComment: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IssuesController],
      providers: [
        { provide: IssuesService, useValue: mockIssuesService },
        { provide: PrismaService, useValue: {} },
        Reflector,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<IssuesController>(IssuesController);
    service = module.get<IssuesService>(IssuesService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  it('should create an issue', async () => {
    const dto = {
      projectId: 'proj-1',
      title: 'Test issue',
      type: IssueType.Bug,
      priority: Priority.High,
      supportLevel: SupportLevel.L1,
    };
    const expected = { id: 'INB-1001', ...dto };
    mockIssuesService.create.mockResolvedValue(expected);

    const result = await controller.create(dto as any, { id: 'user-1', role: UserRole.Admin });
    expect(result).toEqual(expected);
    expect(mockIssuesService.create).toHaveBeenCalledWith(dto, 'user-1');
  });

  it('should find all issues with or without authenticated user', async () => {
    const expected = { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } };
    mockIssuesService.findAll.mockResolvedValue(expected);

    expect(await controller.findAll({})).toEqual(expected);
    expect(mockIssuesService.findAll).toHaveBeenCalledWith({});

    expect(await controller.findAll({ q: 'bug' }, { sub: 'user-2' })).toEqual(expected);
    expect(mockIssuesService.findAll).toHaveBeenCalledWith({ q: 'bug' }, 'user-2');
  });

  it('should find one issue and update mutable attributes', async () => {
    mockIssuesService.findOne.mockResolvedValue({ id: 'INB-1001' });
    expect(await controller.findOne('INB-1001')).toEqual({ id: 'INB-1001' });

    mockIssuesService.update.mockResolvedValue({ id: 'INB-1001', title: 'Updated' });
    const res = await controller.update('INB-1001', { title: 'Updated' } as any, { sub: 'user-9' });
    expect(res.title).toBe('Updated');
    expect(mockIssuesService.update).toHaveBeenCalledWith('INB-1001', { title: 'Updated' }, 'user-9');
  });

  it('should update an issue status', async () => {
    const expected = { id: 'INB-1001', status: IssueStatus.In_Progress };
    mockIssuesService.updateStatus.mockResolvedValue(expected);

    const result = await controller.updateStatus('INB-1001', { status: IssueStatus.In_Progress }, { id: 'user-1' });
    expect(result).toEqual(expected);
    expect(mockIssuesService.updateStatus).toHaveBeenCalledWith('INB-1001', { status: IssueStatus.In_Progress }, 'user-1');
  });

  it('should escalate and remove an issue', async () => {
    const escalateDto = { toLevel: SupportLevel.L2, reason: 'Escalation required' };
    mockIssuesService.escalate.mockResolvedValue({ id: 'INB-1001', supportLevel: SupportLevel.L2 });
    expect(await controller.escalate('INB-1001', escalateDto, { id: 'user-1' })).toEqual({
      id: 'INB-1001',
      supportLevel: SupportLevel.L2,
    });

    mockIssuesService.remove.mockResolvedValue({ success: true, deletedId: 'INB-1001' });
    expect(await controller.remove('INB-1001')).toEqual({ success: true, deletedId: 'INB-1001' });
  });

  it('should handle list, add, edit, and delete comments', async () => {
    mockIssuesService.listComments.mockResolvedValue([{ id: 'comm-1' }]);
    expect(await controller.listComments('INB-1001')).toEqual([{ id: 'comm-1' }]);

    mockIssuesService.addComment.mockResolvedValue({ id: 'comm-1', content: 'Hello' });
    expect(await controller.addComment('INB-1001', { content: 'Hello' } as any, { id: 'user-1' })).toEqual({
      id: 'comm-1',
      content: 'Hello',
    });

    mockIssuesService.editComment.mockResolvedValue({ id: 'comm-1', content: 'Edited' });
    expect(
      await controller.editComment('comm-1', { content: 'Edited' }, { id: 'user-1', role: UserRole.Admin }),
    ).toEqual({ id: 'comm-1', content: 'Edited' });
    expect(mockIssuesService.editComment).toHaveBeenCalledWith('comm-1', 'Edited', 'user-1', UserRole.Admin);

    mockIssuesService.deleteComment.mockResolvedValue({ success: true });
    expect(
      await controller.deleteComment('comm-1', { sub: 'user-1', role: UserRole.Developer }),
    ).toEqual({ success: true });
    expect(mockIssuesService.deleteComment).toHaveBeenCalledWith('comm-1', 'user-1', UserRole.Developer);
  });
});
