import { Test, TestingModule } from '@nestjs/testing';
import { SettingsService, DEFAULT_SETTINGS } from './settings.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SettingsService', () => {
  let service: SettingsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      settings: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<SettingsService>(SettingsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getSettings', () => {
    it('should return existing singleton settings if present', async () => {
      prisma.settings.findUnique.mockResolvedValue({
        id: 'singleton',
        appName: 'Custom Desk',
      });

      const result = await service.getSettings();

      expect(prisma.settings.findUnique).toHaveBeenCalledWith({ where: { id: 'singleton' } });
      expect(result.appName).toBe('Custom Desk');
      expect(prisma.settings.create).not.toHaveBeenCalled();
    });

    it('should seed default settings if record does not exist', async () => {
      prisma.settings.findUnique.mockResolvedValue(null);
      prisma.settings.create.mockResolvedValue(DEFAULT_SETTINGS);

      const result = await service.getSettings();

      expect(prisma.settings.create).toHaveBeenCalledWith({ data: DEFAULT_SETTINGS });
      expect(result).toEqual(DEFAULT_SETTINGS);
    });
  });

  describe('updateSettings', () => {
    it('should update workspace settings', async () => {
      prisma.settings.findUnique.mockResolvedValue(DEFAULT_SETTINGS);
      prisma.settings.update.mockResolvedValue({
        ...DEFAULT_SETTINGS,
        appName: 'Enterprise Portal',
        theme: 'dark',
      });

      const updateDto = { appName: 'Enterprise Portal', theme: 'dark' };
      const result = await service.updateSettings(updateDto);

      expect(prisma.settings.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'singleton' },
          data: expect.objectContaining({
            appName: 'Enterprise Portal',
            theme: 'dark',
          }),
        }),
      );
      expect(result.appName).toBe('Enterprise Portal');
      expect(result.theme).toBe('dark');
    });
  });

  describe('resetSettings', () => {
    it('should reset workspace settings to defaults', async () => {
      prisma.settings.findUnique.mockResolvedValue({
        id: 'singleton',
        appName: 'Modified App',
      });
      prisma.settings.update.mockResolvedValue(DEFAULT_SETTINGS);

      const result = await service.resetSettings();

      expect(prisma.settings.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'singleton' },
          data: expect.objectContaining({
            appName: DEFAULT_SETTINGS.appName,
            workspaceName: DEFAULT_SETTINGS.workspaceName,
          }),
        }),
      );
      expect(result).toEqual(DEFAULT_SETTINGS);
    });

    it('should sync active unresolved issues when slaSettings are updated', async () => {
      prisma.issue = { updateMany: jest.fn().mockResolvedValue({ count: 3 }) };
      prisma.settings.findUnique.mockResolvedValue(DEFAULT_SETTINGS);
      const customSla = {
        l1ResponseHours: 10,
        l1ResolutionHours: 40,
        l2ResponseHours: 6,
        l2ResolutionHours: 24,
        l3ResponseHours: 3,
        l3ResolutionHours: 12,
        warningThresholdHours: 5,
      };
      prisma.settings.update.mockResolvedValue({ ...DEFAULT_SETTINGS, slaSettings: customSla });

      await service.updateSettings({ slaSettings: customSla });

      expect(prisma.issue.updateMany).toHaveBeenCalledTimes(3);
      expect(prisma.issue.updateMany).toHaveBeenCalledWith({
        where: { supportLevel: 'L1', status: { notIn: ['Resolved', 'Closed'] } },
        data: { responseSLAHours: 10, resolutionSLAHours: 40 },
      });
    });
  });
});

