import { Test, TestingModule } from '@nestjs/testing';
import { RefreshTokenUseCase } from './refresh-token.use-case';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { TokenService } from '../../../infra/auth/services/token.service';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';
import { TokenExpiredException } from '../../../core/exceptions';

describe('RefreshTokenUseCase', () => {
  let useCase: RefreshTokenUseCase;
  let prismaService: { refreshToken: { findUnique: jest.Mock } };
  let tokenService: { generateTokenPair: jest.Mock };
  let refreshTokenService: { rotate: jest.Mock; revoke: jest.Mock };

  const mockUser = {
    id: 'user-id-123',
    email: 'test@example.com',
    name: 'Test User',
    avatar: null,
    isActive: true,
    memberships: [
      {
        id: 'membership-id-1',
        companyId: 'company-id-1',
        isOwner: true,
        company: { name: 'Test Company' },
        role: { name: 'owner' },
      },
    ],
  };

  const mockNewRefreshToken = {
    id: 'new-refresh-token-id',
    token: 'new-secure-refresh-token-value',
  };

  const mockTokenPair = {
    accessToken: 'new-access-token-123',
    refreshToken: 'jwt-refresh-token-123',
    expiresIn: 900,
  };

  beforeEach(async () => {
    prismaService = {
      refreshToken: {
        findUnique: jest.fn(),
      },
    };

    tokenService = {
      generateTokenPair: jest.fn(),
    };

    refreshTokenService = {
      rotate: jest.fn(),
      revoke: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefreshTokenUseCase,
        { provide: PrismaService, useValue: prismaService },
        { provide: TokenService, useValue: tokenService },
        { provide: RefreshTokenService, useValue: refreshTokenService },
      ],
    }).compile();

    useCase = module.get<RefreshTokenUseCase>(RefreshTokenUseCase);
  });

  describe('execute', () => {
    it('should refresh tokens successfully and return new token pair', async () => {
      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue({
        id: mockNewRefreshToken.id,
        user: mockUser,
      });
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute({
        refreshToken: 'old-refresh-token',
      });

      expect(result).toEqual({
        accessToken: mockTokenPair.accessToken,
        refreshToken: mockNewRefreshToken.token,
        expiresIn: mockTokenPair.expiresIn,
        user: {
          id: mockUser.id,
          email: mockUser.email,
          name: mockUser.name,
          avatar: mockUser.avatar,
          memberships: [
            {
              id: 'membership-id-1',
              companyId: 'company-id-1',
              companyName: 'Test Company',
              role: 'owner',
              isOwner: true,
            },
          ],
        },
      });
    });

    it('should call rotate with old refresh token', async () => {
      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue({
        id: mockNewRefreshToken.id,
        user: mockUser,
      });
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute({ refreshToken: 'old-refresh-token' });

      expect(refreshTokenService.rotate).toHaveBeenCalledWith(
        'old-refresh-token',
      );
    });

    it('should throw TokenExpiredException when rotate fails', async () => {
      refreshTokenService.rotate.mockRejectedValue(new TokenExpiredException());

      await expect(
        useCase.execute({ refreshToken: 'invalid-token' }),
      ).rejects.toThrow(TokenExpiredException);
    });

    it('should throw TokenExpiredException when refresh token not found after rotation', async () => {
      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue(null);

      await expect(
        useCase.execute({ refreshToken: 'old-refresh-token' }),
      ).rejects.toThrow(TokenExpiredException);
    });

    it('should throw TokenExpiredException when user is null', async () => {
      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue({
        id: mockNewRefreshToken.id,
        user: null,
      });

      await expect(
        useCase.execute({ refreshToken: 'old-refresh-token' }),
      ).rejects.toThrow(TokenExpiredException);
    });

    it('should revoke new token and throw when user is inactive', async () => {
      const inactiveUser = { ...mockUser, isActive: false };
      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue({
        id: mockNewRefreshToken.id,
        user: inactiveUser,
      });

      await expect(
        useCase.execute({ refreshToken: 'old-refresh-token' }),
      ).rejects.toThrow(TokenExpiredException);

      expect(refreshTokenService.revoke).toHaveBeenCalledWith(
        mockNewRefreshToken.token,
      );
    });

    it('should fetch refresh token with user and memberships', async () => {
      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue({
        id: mockNewRefreshToken.id,
        user: mockUser,
      });
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute({ refreshToken: 'old-refresh-token' });

      expect(prismaService.refreshToken.findUnique).toHaveBeenCalledWith({
        where: { id: mockNewRefreshToken.id },
        include: {
          user: {
            include: {
              memberships: {
                where: { isActive: true },
                include: {
                  company: true,
                  role: true,
                },
              },
            },
          },
        },
      });
    });

    it('should generate new token pair with correct parameters', async () => {
      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue({
        id: mockNewRefreshToken.id,
        user: mockUser,
      });
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute({ refreshToken: 'old-refresh-token' });

      expect(tokenService.generateTokenPair).toHaveBeenCalledWith(
        mockUser.id,
        mockUser.email,
        mockNewRefreshToken.id,
      );
    });

    it('should return user with multiple memberships', async () => {
      const userWithMultipleMemberships = {
        ...mockUser,
        memberships: [
          ...mockUser.memberships,
          {
            id: 'membership-id-2',
            companyId: 'company-id-2',
            isOwner: false,
            company: { name: 'Another Company' },
            role: { name: 'member' },
          },
        ],
      };

      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue({
        id: mockNewRefreshToken.id,
        user: userWithMultipleMemberships,
      });
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute({
        refreshToken: 'old-refresh-token',
      });

      expect(result.user.memberships).toHaveLength(2);
      expect(result.user.memberships[1]).toEqual({
        id: 'membership-id-2',
        companyId: 'company-id-2',
        companyName: 'Another Company',
        role: 'member',
        isOwner: false,
      });
    });

    it('should return user with empty memberships array', async () => {
      const userWithNoMemberships = {
        ...mockUser,
        memberships: [],
      };

      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue({
        id: mockNewRefreshToken.id,
        user: userWithNoMemberships,
      });
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute({
        refreshToken: 'old-refresh-token',
      });

      expect(result.user.memberships).toHaveLength(0);
    });

    it('should return new refresh token value in response', async () => {
      refreshTokenService.rotate.mockResolvedValue(mockNewRefreshToken);
      prismaService.refreshToken.findUnique.mockResolvedValue({
        id: mockNewRefreshToken.id,
        user: mockUser,
      });
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute({
        refreshToken: 'old-refresh-token',
      });

      expect(result.refreshToken).toBe(mockNewRefreshToken.token);
    });
  });
});
