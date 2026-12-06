const vi = jest;
import { Test, TestingModule } from '@nestjs/testing';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

describe('ReportsController', () => {
  let controller: ReportsController;
  let reportsService: {
    getSummary: jest.Mock;
    getSlaMetrics: jest.Mock;
  };

  beforeEach(async () => {
    reportsService = {
      getSummary: vi.fn(),
      getSlaMetrics: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [{ provide: ReportsService, useValue: reportsService }],
    }).compile();

    controller = module.get<ReportsController>(ReportsController);
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return summary and SLA metrics for optional projectId', async () => {
    reportsService.getSummary.mockResolvedValue({ totalIssues: 12 });
    expect(await controller.getSummary('proj-1')).toEqual({ totalIssues: 12 });
    expect(reportsService.getSummary).toHaveBeenCalledWith('proj-1');

    reportsService.getSlaMetrics.mockResolvedValue({ compliancePercentage: 95 });
    expect(await controller.getSlaMetrics(undefined)).toEqual({ compliancePercentage: 95 });
    expect(reportsService.getSlaMetrics).toHaveBeenCalledWith(undefined);
  });
});
