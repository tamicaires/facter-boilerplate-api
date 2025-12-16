import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import { TokenService } from '../services/token.service';
import { COOKIE_NAMES } from '../../http/utils/cookie.utils';

interface MockRequest {
  headers: { authorization?: string };
  cookies?: Record<string, string>;
  user?: { id: string; email: string };
}

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let tokenService: { verifyAccessToken: jest.Mock };

  const createMockExecutionContext = (
    authorizationHeader?: string,
    cookies?: Record<string, string>,
  ): ExecutionContext => {
    const mockRequest: MockRequest = {
      headers: {
        authorization: authorizationHeader,
      },
      cookies,
      user: undefined,
    };

    return {
      switchToHttp: () => ({
        getRequest: <T>(): T => mockRequest as T,
      }),
    } as ExecutionContext;
  };

  beforeEach(async () => {
    tokenService = {
      verifyAccessToken: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtAuthGuard,
        { provide: TokenService, useValue: tokenService },
      ],
    }).compile();

    guard = module.get<JwtAuthGuard>(JwtAuthGuard);
  });

  describe('canActivate', () => {
    it('should return true and attach user to request when token is valid', async () => {
      const context = createMockExecutionContext('Bearer valid-token');
      tokenService.verifyAccessToken.mockResolvedValue({
        sub: 'user-id-123',
        email: 'test@example.com',
      });

      const result = await guard.canActivate(context);
      const request = context.switchToHttp().getRequest<MockRequest>();

      expect(result).toBe(true);
      expect(request.user).toEqual({
        id: 'user-id-123',
        email: 'test@example.com',
      });
    });

    it('should throw UnauthorizedException when no authorization header', async () => {
      const context = createMockExecutionContext(undefined);

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(guard.canActivate(context)).rejects.toThrow(
        'Token não fornecido',
      );
    });

    it('should throw UnauthorizedException when authorization header is not Bearer', async () => {
      const context = createMockExecutionContext('Basic some-credentials');

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(guard.canActivate(context)).rejects.toThrow(
        'Token não fornecido',
      );
    });

    it('should throw UnauthorizedException when token is invalid', async () => {
      const context = createMockExecutionContext('Bearer invalid-token');
      tokenService.verifyAccessToken.mockResolvedValue(null);

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(guard.canActivate(context)).rejects.toThrow(
        'Token inválido',
      );
    });

    it('should call tokenService.verifyAccessToken with extracted token', async () => {
      const context = createMockExecutionContext('Bearer my-access-token');
      tokenService.verifyAccessToken.mockResolvedValue({
        sub: 'user-id',
        email: 'email@test.com',
      });

      await guard.canActivate(context);

      expect(tokenService.verifyAccessToken).toHaveBeenCalledWith(
        'my-access-token',
      );
    });

    it('should handle empty authorization header', async () => {
      const context = createMockExecutionContext('');

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should handle Bearer without token', async () => {
      const context = createMockExecutionContext('Bearer ');

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should extract token from cookie when present', async () => {
      const context = createMockExecutionContext(undefined, {
        [COOKIE_NAMES.ACCESS_TOKEN]: 'cookie-token',
      });
      tokenService.verifyAccessToken.mockResolvedValue({
        sub: 'user-id-123',
        email: 'test@example.com',
      });

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(tokenService.verifyAccessToken).toHaveBeenCalledWith(
        'cookie-token',
      );
    });

    it('should prefer cookie token over header token', async () => {
      const context = createMockExecutionContext('Bearer header-token', {
        [COOKIE_NAMES.ACCESS_TOKEN]: 'cookie-token',
      });
      tokenService.verifyAccessToken.mockResolvedValue({
        sub: 'user-id-123',
        email: 'test@example.com',
      });

      await guard.canActivate(context);

      expect(tokenService.verifyAccessToken).toHaveBeenCalledWith(
        'cookie-token',
      );
    });

    it('should fallback to header when cookie is not present', async () => {
      const context = createMockExecutionContext('Bearer header-token', {});
      tokenService.verifyAccessToken.mockResolvedValue({
        sub: 'user-id-123',
        email: 'test@example.com',
      });

      await guard.canActivate(context);

      expect(tokenService.verifyAccessToken).toHaveBeenCalledWith(
        'header-token',
      );
    });
  });
});
