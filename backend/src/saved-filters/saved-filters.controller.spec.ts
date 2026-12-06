import { Test, TestingModule } from '@nestjs/testing';
import { SavedFiltersController } from './saved-filters.controller';
import { SavedFiltersService } from './saved-filters.service';

describe('SavedFiltersController', () => {
  let controller: SavedFiltersController;
  let savedFiltersService: {
    findAll: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
  };

  beforeEach(async () => {
    savedFiltersService = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SavedFiltersController],
      providers: [{ provide: SavedFiltersService, useValue: savedFiltersService }],
    }).compile();

    controller = module.get<SavedFiltersController>(SavedFiltersController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should handle findAll, findOne, create, update, and remove using user.id or user.sub', async () => {
    savedFiltersService.findAll.mockResolvedValue([{ id: 'f1' }]);
    expect(await controller.findAll({ id: 'u1' }, { search: 'open' } as any)).toEqual([{ id: 'f1' }]);
    expect(savedFiltersService.findAll).toHaveBeenCalledWith('u1', { search: 'open' });

    savedFiltersService.findOne.mockResolvedValue({ id: 'f1' });
    expect(await controller.findOne('f1', { sub: 'u2' })).toEqual({ id: 'f1' });
    expect(savedFiltersService.findOne).toHaveBeenCalledWith('f1', 'u2');

    savedFiltersService.create.mockResolvedValue({ id: 'f2', name: 'My Bugs' });
    expect(await controller.create({ name: 'My Bugs' } as any, { id: 'u1' })).toEqual({
      id: 'f2',
      name: 'My Bugs',
    });

    savedFiltersService.update.mockResolvedValue({ id: 'f2', name: 'Renamed' });
    expect(await controller.update('f2', { name: 'Renamed' } as any, { sub: 'u2' })).toEqual({
      id: 'f2',
      name: 'Renamed',
    });

    savedFiltersService.remove.mockResolvedValue({ success: true });
    expect(await controller.remove('f2', { id: 'u1' })).toEqual({ success: true });
  });
});
