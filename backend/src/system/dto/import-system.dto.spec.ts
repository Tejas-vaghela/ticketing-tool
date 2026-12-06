import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ImportSystemDto } from './import-system.dto';

describe('ImportSystemDto', () => {
  it('should accept export snapshot payload including recordCounts under strict whitelist validation', async () => {
    const payload = {
      version: '1.0.0',
      exportedAt: '2026-12-03T00:00:00.000Z',
      exportedBy: 'user-1',
      recordCounts: { users: 8, issues: 50 },
      data: { users: [], projects: [], issues: [] },
    };

    const instance = plainToInstance(ImportSystemDto, payload);
    const errors = await validate(instance, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors).toHaveLength(0);
  });
});
