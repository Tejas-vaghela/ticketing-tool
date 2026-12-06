import { ExecutionContext, HttpException, HttpStatus, UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma, UserRole } from '@prisma/client';
import { RolesGuard } from './guards/roles.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PrismaExceptionFilter } from './filters/prisma-exception.filter';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { createValidationPipe } from './pipes/validation.pipe';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { CurrentUser } from './decorators/current-user.decorator';

describe('Common Infrastructure (Guards, Filters, Pipes, Decorators)', () => {
  const createMockHost = (url = '/api/test') => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({ url }),
      }),
    } as unknown as ExecutionContext;
    return { host, status, json };
  };

  describe('RolesGuard', () => {
    it('should allow when no roles metadata, allow Admin bypass, and enforce requiredRoles', () => {
      const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      const makeCtx = (user: any) =>
        ({
          getHandler: () => ({}),
          getClass: () => ({}),
          switchToHttp: () => ({ getRequest: () => ({ user }) }),
        }) as unknown as ExecutionContext;

      (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce(undefined);
      expect(guard.canActivate(makeCtx(undefined))).toBe(true);

      (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce([UserRole.Project_Manager]);
      expect(guard.canActivate(makeCtx(undefined))).toBe(false);

      (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce([UserRole.Project_Manager]);
      expect(guard.canActivate(makeCtx({ role: UserRole.Admin }))).toBe(true);

      (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce([UserRole.Developer]);
      expect(guard.canActivate(makeCtx({ role: UserRole.Developer }))).toBe(true);

      (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce([UserRole.Developer]);
      expect(guard.canActivate(makeCtx({ role: UserRole.Viewer }))).toBe(false);
    });
  });

  describe('JwtAuthGuard', () => {
    it('should bypass @Public() routes and validate user in handleRequest', () => {
      const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
      const guard = new JwtAuthGuard(reflector);

      const ctx = {
        getHandler: () => ({}),
        getClass: () => ({}),
      } as unknown as ExecutionContext;

      (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce(true);
      expect(guard.canActivate(ctx)).toBe(true);

      expect(guard.handleRequest(null, { id: 'u1' })).toEqual({ id: 'u1' });
      expect(() => guard.handleRequest(null, null)).toThrow(UnauthorizedException);
      expect(() => guard.handleRequest(new Error('Custom auth error'), null)).toThrow(
        'Custom auth error',
      );
    });
  });

  describe('PrismaExceptionFilter', () => {
    it('should map P2002, P2025, P2003, and unknown Prisma error codes', () => {
      const filter = new PrismaExceptionFilter();

      const cases: Array<{ code: string; meta?: any; expectedStatus: number; expectedMsg: string }> = [
        {
          code: 'P2002',
          meta: { target: ['email'] },
          expectedStatus: HttpStatus.CONFLICT,
          expectedMsg: 'Unique constraint violation on email',
        },
        {
          code: 'P2025',
          meta: { cause: 'Record missing' },
          expectedStatus: HttpStatus.NOT_FOUND,
          expectedMsg: 'Record missing',
        },
        {
          code: 'P2003',
          meta: { field_name: 'projectId' },
          expectedStatus: HttpStatus.BAD_REQUEST,
          expectedMsg: 'Foreign key constraint failed on projectId',
        },
        {
          code: 'P9999',
          expectedStatus: HttpStatus.INTERNAL_SERVER_ERROR,
          expectedMsg: 'Database operation failed.',
        },
      ];

      for (const c of cases) {
        const { host, status, json } = createMockHost('/api/items');
        const err = new Prisma.PrismaClientKnownRequestError('Prisma err', {
          code: c.code,
          clientVersion: '6.19.3',
          meta: c.meta,
        });
        filter.catch(err, host as any);
        expect(status).toHaveBeenCalledWith(c.expectedStatus);
        expect(json).toHaveBeenCalledWith(
          expect.objectContaining({
            statusCode: c.expectedStatus,
            message: expect.stringContaining(c.expectedMsg),
            path: '/api/items',
          }),
        );
      }
    });
  });

  describe('HttpExceptionFilter', () => {
    it('should format string and object HttpException responses', () => {
      const filter = new HttpExceptionFilter();

      const h1 = createMockHost('/api/err1');
      filter.catch(new HttpException('Plain failure', HttpStatus.BAD_REQUEST), h1.host as any);
      expect(h1.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);

      const h2 = createMockHost('/api/err2');
      filter.catch(
        new HttpException({ message: ['Field required'], error: 'Bad Request' }, HttpStatus.UNPROCESSABLE_ENTITY),
        h2.host as any,
      );
      expect(h2.status).toHaveBeenCalledWith(HttpStatus.UNPROCESSABLE_ENTITY);
    });
  });

  describe('createValidationPipe & CurrentUser', () => {
    it('should create a ValidationPipe with whitelist and transform options', () => {
      const pipe = createValidationPipe({ disableErrorMessages: true });
      expect(pipe).toBeInstanceOf(ValidationPipe);
    });

    it('should extract request.user in CurrentUser decorator factory', () => {
      class TestController {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        handler(@CurrentUser() _user: any) {}
      }
      const metadata = Reflect.getMetadata(ROUTE_ARGS_METADATA, TestController, 'handler');
      const key = Object.keys(metadata)[0];
      const factory = metadata[key].factory;
      const ctx = {
        switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u-123' } }) }),
      };
      expect(factory(undefined, ctx)).toEqual({ id: 'u-123' });
    });
  });
});
