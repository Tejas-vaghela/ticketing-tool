import { Test, TestingModule } from '@nestjs/testing';
import { ActivityController } from './activity.controller';
import { ActivityService } from './activity.service';

describe('ActivityController', () => {
  let controller: ActivityController;
  let activityService: {
    getFeed: jest.Mock;
    findByIssue: jest.Mock;
    findByProject: jest.Mock;
  };

  beforeEach(async () => {
    activityService = {
      getFeed: jest.fn(),
      findByIssue: jest.fn(),
      findByProject: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ActivityController],
      providers: [{ provide: ActivityService, useValue: activityService }],
    }).compile();

    controller = module.get<ActivityController>(ActivityController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return workspace feed, issue activity, and project activity', async () => {
    const feed = { items: [{ id: 'ev-1' }], hasMore: false, nextCursor: null, total: 1 };
    activityService.getFeed.mockResolvedValue(feed);
    expect(await controller.getFeed({ limit: 10 } as any)).toEqual(feed);
    expect(activityService.getFeed).toHaveBeenCalledWith({ limit: 10 });

    activityService.findByIssue.mockResolvedValue([{ id: 'ev-2' }]);
    expect(await controller.getIssueActivity('INB-1001')).toEqual([{ id: 'ev-2' }]);
    expect(activityService.findByIssue).toHaveBeenCalledWith('INB-1001');

    activityService.findByProject.mockResolvedValue([{ id: 'ev-3' }]);
    expect(await controller.getProjectActivity('proj-1')).toEqual([{ id: 'ev-3' }]);
    expect(activityService.findByProject).toHaveBeenCalledWith('proj-1');
  });
});
