import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  it('should connect onModuleInit and disconnect onModuleDestroy', async () => {
    const service = new PrismaService();
    const connectSpy = jest.spyOn(service, '$connect').mockResolvedValue(undefined);
    const disconnectSpy = jest.spyOn(service, '$disconnect').mockResolvedValue(undefined);

    await service.onModuleInit();
    expect(connectSpy).toHaveBeenCalledTimes(1);

    await service.onModuleDestroy();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });

  it('should log warning without throwing if $connect fails on startup', async () => {
    const service = new PrismaService();
    jest.spyOn(service, '$connect').mockRejectedValue(new Error('DB unreachable'));

    await expect(service.onModuleInit()).resolves.toBeUndefined();
  });
});
