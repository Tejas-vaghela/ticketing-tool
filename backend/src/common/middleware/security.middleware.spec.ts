import { SecurityMiddleware } from './security.middleware';
import { Request, Response } from 'express';

describe('SecurityMiddleware', () => {
  let middleware: SecurityMiddleware;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let nextFunction: jest.Mock;
  let headers: Record<string, string>;

  beforeEach(() => {
    middleware = new SecurityMiddleware();
    SecurityMiddleware.resetCache();
    headers = {};
    nextFunction = jest.fn();

    mockRequest = {
      method: 'GET',
      headers: {},
      socket: { remoteAddress: '192.168.1.1' } as any,
    };

    mockResponse = {
      removeHeader: jest.fn(),
      setHeader: jest.fn((key: string, value: string) => {
        headers[key] = value;
        return mockResponse as Response;
      }),
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
  });

  it('should set Helmet security headers on every request', () => {
    middleware.use(mockRequest as Request, mockResponse as Response, nextFunction);

    expect(mockResponse.removeHeader).toHaveBeenCalledWith('X-Powered-By');
    expect(headers['X-DNS-Prefetch-Control']).toBe('off');
    expect(headers['X-Frame-Options']).toBe('SAMEORIGIN');
    expect(headers['Strict-Transport-Security']).toBe('max-age=15552000; includeSubDomains');
    expect(headers['X-Download-Options']).toBe('noopen');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Origin-Agent-Cluster']).toBe('?1');
    expect(headers['X-Permitted-Cross-Domain-Policies']).toBe('none');
    expect(headers['Referrer-Policy']).toBe('no-referrer');
    expect(headers['X-XSS-Protection']).toBe('0');
    expect(nextFunction).toHaveBeenCalled();
  });

  it('should set rate limit headers and allow read requests within general burst limit', () => {
    middleware.use(mockRequest as Request, mockResponse as Response, nextFunction);

    expect(headers['X-RateLimit-Limit']).toBe('600');
    expect(headers['X-RateLimit-Remaining']).toBe('599');
    expect(Number(headers['X-RateLimit-Reset'])).toBeGreaterThan(0);
    expect(nextFunction).toHaveBeenCalled();
  });

  it('should block read requests exceeding 600 req/min with 429 Too Many Requests', () => {
    for (let i = 0; i < 600; i++) {
      middleware.use(mockRequest as Request, mockResponse as Response, nextFunction);
    }
    expect(nextFunction).toHaveBeenCalledTimes(600);

    // 601st request should be blocked
    middleware.use(mockRequest as Request, mockResponse as Response, nextFunction);
    expect(mockResponse.status).toHaveBeenCalledWith(429);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 429,
        error: 'Too Many Requests',
      }),
    );
    expect(nextFunction).toHaveBeenCalledTimes(600);
  });

  it('should enforce strict 20 req/min brute-force rate limit on auth endpoints', () => {
    mockRequest.method = 'POST';
    mockRequest.url = '/api/auth/login';

    for (let i = 0; i < 20; i++) {
      middleware.use(mockRequest as Request, mockResponse as Response, nextFunction);
    }
    expect(headers['X-RateLimit-Limit']).toBe('20');
    expect(nextFunction).toHaveBeenCalledTimes(20);

    middleware.use(mockRequest as Request, mockResponse as Response, nextFunction);
    expect(mockResponse.status).toHaveBeenCalledWith(429);
    expect(nextFunction).toHaveBeenCalledTimes(20);
  });

  it('should skip rate limiting on OPTIONS preflight requests', () => {
    mockRequest.method = 'OPTIONS';
    middleware.use(mockRequest as Request, mockResponse as Response, nextFunction);

    expect(headers['X-Frame-Options']).toBe('SAMEORIGIN');
    expect(headers['X-RateLimit-Limit']).toBeUndefined();
    expect(nextFunction).toHaveBeenCalledTimes(1);
  });
});
