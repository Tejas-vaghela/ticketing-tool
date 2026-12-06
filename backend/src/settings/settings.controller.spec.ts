const vi = jest;
import { Test, TestingModule } from '@nestjs/testing';
import { SettingsController } from './settings.controller.js';
import { SettingsService } from './settings.service.js';

describe('SettingsController', () => {
  let controller: SettingsController;
  let settingsService: {
    getSettings: jest.Mock;
    updateSettings: jest.Mock;
    resetSettings: jest.Mock;
  };

  beforeEach(async () => {
    settingsService = {
      getSettings: vi.fn(),
      updateSettings: vi.fn(),
      resetSettings: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SettingsController],
      providers: [{ provide: SettingsService, useValue: settingsService }],
    }).compile();

    controller = module.get<SettingsController>(SettingsController);
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should get, update, and reset workspace settings', async () => {
    settingsService.getSettings.mockResolvedValue({ id: 'global', siteName: 'Inbox' });
    expect(await controller.getSettings()).toEqual({ id: 'global', siteName: 'Inbox' });

    settingsService.updateSettings.mockResolvedValue({ id: 'global', siteName: 'Inbox Pro' });
    expect(await controller.updateSettings({ siteName: 'Inbox Pro' } as any)).toEqual({
      id: 'global',
      siteName: 'Inbox Pro',
    });

    settingsService.resetSettings.mockResolvedValue({ id: 'global', siteName: 'Inbox' });
    expect(await controller.resetSettings()).toEqual({ id: 'global', siteName: 'Inbox' });
  });
});
