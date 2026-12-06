import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy, JwtPayload } from './jwt.strategy';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let mockPrisma: any;
  let mockConfigService: Partial<ConfigService>;

  const validPayload: JwtPayload = {
    sub: 'user-1',
    email: 'admin@test.com',
    role: 'Admin',
    supportLevels: ['L1', 'L2'],
  };

  beforeEach(() => {
    mockConfigService = {
      get: jest.fn().mockReturnValue('test-jwt-secret'),
    };
    mockPrisma = {
      user: {
        findUnique: jest.fn(),
      },
    };
    strategy = new JwtStrategy(mockConfigService as ConfigService, mockPrisma);
  });

  it('should throw UnauthorizedException when token payload is missing sub', async () => {
    await expect(strategy.validate({} as JwtPayload)).rejects.toThrow(UnauthorizedException);
  });

  it('should return safe user without password when database user exists', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      name: 'Admin User',
      email: 'admin@test.com',
      password: 'hashed-password',
      role: 'Admin',
    });

    const result = await strategy.validate(validPayload);
    expect(result).toEqual({
      id: 'user-1',
      name: 'Admin User',
      email: 'admin@test.com',
      role: 'Admin',
    });
    expect((result as any).password).toBeUndefined();
  });

  it('should throw UnauthorizedException when database query succeeds and user does not exist', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);

    await expect(strategy.validate(validPayload)).rejects.toThrow(UnauthorizedException);
  });

  it('should fall back to token payload claims only when database lookup throws', async () => {
    mockPrisma.user.findUnique.mockRejectedValue(new Error('DB connection unavailable'));

    const result = await strategy.validate(validPayload);
    expect(result).toEqual({
      id: 'user-1',
      email: 'admin@test.com',
      role: 'Admin',
      supportLevels: ['L1', 'L2'],
    });
  });
});
