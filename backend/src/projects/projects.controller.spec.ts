import { Test, TestingModule } from '@nestjs/testing';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { ProjectStatus } from '@prisma/client';

describe('ProjectsController', () => {
  let controller: ProjectsController;
  let projectsService: {
    findAll: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
  };

  beforeEach(async () => {
    projectsService = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProjectsController],
      providers: [{ provide: ProjectsService, useValue: projectsService }],
    }).compile();

    controller = module.get<ProjectsController>(ProjectsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should delegate findAll, findOne, create, update, and remove to ProjectsService', async () => {
    projectsService.findAll.mockResolvedValue([{ id: 'p1', key: 'INB' }]);
    expect(await controller.findAll({ q: 'inb' } as any)).toEqual([{ id: 'p1', key: 'INB' }]);
    expect(projectsService.findAll).toHaveBeenCalledWith({ q: 'inb' });

    projectsService.findOne.mockResolvedValue({ id: 'p1', key: 'INB' });
    expect(await controller.findOne('INB')).toEqual({ id: 'p1', key: 'INB' });
    expect(projectsService.findOne).toHaveBeenCalledWith('INB');

    const createDto = { key: 'INB', name: 'Inbox', leadId: 'u1', status: ProjectStatus.Active };
    projectsService.create.mockResolvedValue({ id: 'p1', ...createDto });
    expect(await controller.create(createDto as any)).toEqual({ id: 'p1', ...createDto });

    projectsService.update.mockResolvedValue({ id: 'p1', name: 'Inbox v2' });
    expect(await controller.update('p1', { name: 'Inbox v2' } as any)).toEqual({
      id: 'p1',
      name: 'Inbox v2',
    });

    projectsService.remove.mockResolvedValue({ message: 'Deleted' });
    expect(await controller.remove('p1')).toEqual({ message: 'Deleted' });
  });
});
