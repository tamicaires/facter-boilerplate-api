import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { TokenService } from './token.service';

describe('TokenService', () => {
  let service: TokenService;
  let jwtService: JwtService;

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config: Record<string, string | number> = {
        'jwt.secret': 'test-secret',
        'jwt.expiresIn': '15m',
        'jwt.refreshSecret': 'test-refresh-secret',
        'jwt.refreshExpiresInDays': 7,
      };
      return config[key];
    }),
  };

  const mockJwtService = {
    signAsync: jest.fn().mockResolvedValue('mock-token'),
    verifyAsync: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TokenService,
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<TokenService>(TokenService);
    jwtService = module.get<JwtService>(JwtService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateAccessToken', () => {
    it('should generate access token with correct payload', async () => {
      const userId = 'user-123';
      const email = 'test@example.com';

      await service.generateAccessToken(userId, email);

      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        {
          sub: userId,
          email,
          type: 'access',
        },
        {
          secret: 'test-secret',
          expiresIn: '15m',
        },
      );
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate refresh token with correct payload', async () => {
      const userId = 'user-123';
      const tokenId = 'token-123';

      await service.generateRefreshToken(userId, tokenId);

      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        {
          sub: userId,
          jti: tokenId,
          type: 'refresh',
        },
        {
          secret: 'test-refresh-secret',
          expiresIn: '7d',
        },
      );
    });
  });

  describe('generateTokenPair', () => {
    it('should generate both access and refresh tokens', async () => {
      const userId = 'user-123';
      const email = 'test@example.com';
      const refreshTokenId = 'refresh-123';

      const result = await service.generateTokenPair(
        userId,
        email,
        refreshTokenId,
      );

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('expiresIn');
      expect(result.expiresIn).toBe(900); // 15 minutes in seconds
    });
  });

  describe('verifyAccessToken', () => {
    it('should return payload for valid access token', async () => {
      const mockPayload = {
        sub: 'user-123',
        email: 'test@example.com',
        type: 'access' as const,
      };
      mockJwtService.verifyAsync.mockResolvedValue(mockPayload);

      const result = await service.verifyAccessToken('valid-token');

      expect(result).toEqual(mockPayload);
    });

    it('should return null for invalid token', async () => {
      mockJwtService.verifyAsync.mockRejectedValue(new Error('Invalid token'));

      const result = await service.verifyAccessToken('invalid-token');

      expect(result).toBeNull();
    });

    it('should return null for refresh token used as access', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        sub: 'user-123',
        type: 'refresh',
      });

      const result = await service.verifyAccessToken('refresh-token');

      expect(result).toBeNull();
    });
  });

  describe('verifyRefreshToken', () => {
    it('should return payload for valid refresh token', async () => {
      const mockPayload = {
        sub: 'user-123',
        jti: 'token-123',
        type: 'refresh' as const,
      };
      mockJwtService.verifyAsync.mockResolvedValue(mockPayload);

      const result = await service.verifyRefreshToken('valid-token');

      expect(result).toEqual(mockPayload);
    });

    it('should return null for access token used as refresh', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        sub: 'user-123',
        type: 'access',
      });

      const result = await service.verifyRefreshToken('access-token');

      expect(result).toBeNull();
    });
  });
});
