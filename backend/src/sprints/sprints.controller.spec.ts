const vi = jest;
import { Test, TestingModule } from '@nestjs/testing';
import { SprintsController } from './sprints.controller.js';
import { SprintsService } from './sprints.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { SprintStatus, UserRole } from '@prisma/client';

describe('SprintsController', () => {
  let controller: SprintsController;
  let service: SprintsService;

  const mockSprintsService = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    findByProject: vi.fn(),
    update: vi.fn(),
    start: vi.fn(),
    complete: vi.fn(),
    remove: vi.fn(),
    getSprintIssues: vi.fn(),
    getSprintProgress: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SprintsController],
      providers: [
        { provide: SprintsService, useValue: mockSprintsService },
        { provide: PrismaService, useValue: {} },
        Reflector,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<SprintsController>(SprintsController);
    service = module.get<SprintsService>(SprintsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  it('should create a sprint', async () => {
    const dto = {
      projectId: 'proj-1',
      name: 'Sprint 10',
      startDate: '2026-11-01T00:00:00.000Z',
      endDate: '2026-11-15T00:00:00.000Z',
      goal: 'Deliver sprint tests',
    };
    const expected = { id: 'sprint-10', ...dto, status: SprintStatus.planned };
    mockSprintsService.create.mockResolvedValue(expected);

    const result = await controller.create(dto as any, { id: 'user-1', role: UserRole.Admin });
    expect(result).toEqual(expected);
    expect(mockSprintsService.create).toHaveBeenCalledWith(dto, 'user-1');
  });

  it('should list sprints, find by ID, get issues, and get progress', async () => {
    mockSprintsService.findAll.mockResolvedValue([{ id: 'sprint-1' }]);
    expect(await controller.findAll({ projectId: 'proj-1' })).toEqual([{ id: 'sprint-1' }]);

    mockSprintsService.findOne.mockResolvedValue({ id: 'sprint-1' });
    expect(await controller.findOne('sprint-1')).toEqual({ id: 'sprint-1' });

    mockSprintsService.getSprintIssues.mockResolvedValue([{ id: 'INB-1' }]);
    expect(await controller.getIssues('sprint-1')).toEqual([{ id: 'INB-1' }]);
    expect(mockSprintsService.getSprintIssues).toHaveBeenCalledWith('sprint-1');

    mockSprintsService.getSprintProgress.mockResolvedValue({ progressPercentage: 50 });
    expect(await controller.getProgress('sprint-1')).toEqual({ progressPercentage: 50 });
    expect(mockSprintsService.getSprintProgress).toHaveBeenCalledWith('sprint-1');
  });

  it('should update, start, complete via POST and PATCH, and delete a sprint', async () => {
    mockSprintsService.update.mockResolvedValue({ id: 'sprint-1', name: 'Updated' });
    expect(await controller.update('sprint-1', { name: 'Updated' }, { sub: 'user-2' })).toEqual({
      id: 'sprint-1',
      name: 'Updated',
    });

    mockSprintsService.start.mockResolvedValue({ id: 'sprint-1', status: SprintStatus.active });
    expect(await controller.start('sprint-1', { id: 'user-1' })).toEqual({
      id: 'sprint-1',
      status: SprintStatus.active,
    });

    const response = { sprint: { id: 'sprint-1', status: SprintStatus.completed }, rolledOverIssuesCount: 2 };
    mockSprintsService.complete.mockResolvedValue(response);
    expect(await controller.completePost('sprint-1', { targetSprintId: 'sprint-2' }, { id: 'user-1' })).toEqual(
      response,
    );
    expect(await controller.completePatch('sprint-1', { targetSprintId: 'sprint-2' }, { sub: 'user-3' })).toEqual(
      response,
    );
    expect(mockSprintsService.complete).toHaveBeenCalledWith(
      'sprint-1',
      { targetSprintId: 'sprint-2' },
      'user-3',
    );

    mockSprintsService.remove.mockResolvedValue({ success: true, id: 'sprint-1' });
    expect(await controller.remove('sprint-1', { id: 'user-1' })).toEqual({
      success: true,
      id: 'sprint-1',
    });
  });
});
