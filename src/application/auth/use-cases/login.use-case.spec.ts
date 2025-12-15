import { Test, TestingModule } from '@nestjs/testing';
import { LoginUseCase } from './login.use-case';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { PasswordService } from '../../../infra/auth/services/password.service';
import { TokenService } from '../../../infra/auth/services/token.service';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';
import { InvalidCredentialsException } from '../../../core/exceptions';

describe('LoginUseCase', () => {
  let useCase: LoginUseCase;
  let prismaService: { user: { findUnique: jest.Mock } };
  let passwordService: { compare: jest.Mock };
  let tokenService: { generateTokenPair: jest.Mock };
  let refreshTokenService: { create: jest.Mock };

  const mockUser = {
    id: 'user-id-123',
    email: 'test@example.com',
    password: 'hashed-password',
    name: 'Test User',
    avatar: null,
    isActive: true,
    emailVerified: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    memberships: [
      {
        id: 'membership-id-1',
        userId: 'user-id-123',
        companyId: 'company-id-1',
        roleId: 'role-id-1',
        isOwner: true,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        company: {
          id: 'company-id-1',
          name: 'Test Company',
          slug: 'test-company',
          logo: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        role: {
          id: 'role-id-1',
          name: 'owner',
          description: 'Owner role',
          companyId: 'company-id-1',
          isDefault: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
    ],
  };

  const mockTokenPair = {
    accessToken: 'access-token-123',
    refreshToken: 'jwt-refresh-token-123',
    expiresIn: 900,
  };

  const mockRefreshToken = {
    id: 'refresh-token-id-123',
    token: 'secure-refresh-token-value',
  };

  beforeEach(async () => {
    prismaService = {
      user: {
        findUnique: jest.fn(),
      },
    };

    passwordService = {
      compare: jest.fn(),
    };

    tokenService = {
      generateTokenPair: jest.fn(),
    };

    refreshTokenService = {
      create: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoginUseCase,
        { provide: PrismaService, useValue: prismaService },
        { provide: PasswordService, useValue: passwordService },
        { provide: TokenService, useValue: tokenService },
        { provide: RefreshTokenService, useValue: refreshTokenService },
      ],
    }).compile();

    useCase = module.get<LoginUseCase>(LoginUseCase);
  });

  describe('execute', () => {
    it('should login successfully and return tokens with user data', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      passwordService.compare.mockResolvedValue(true);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result).toEqual({
        accessToken: mockTokenPair.accessToken,
        refreshToken: mockRefreshToken.token,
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

    it('should throw InvalidCredentialsException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        useCase.execute({
          email: 'nonexistent@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(InvalidCredentialsException);
    });

    it('should throw InvalidCredentialsException when user is inactive', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });

      await expect(
        useCase.execute({
          email: 'test@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(InvalidCredentialsException);
    });

    it('should throw InvalidCredentialsException when password is invalid', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      passwordService.compare.mockResolvedValue(false);

      await expect(
        useCase.execute({
          email: 'test@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(InvalidCredentialsException);
    });

    it('should query user with memberships in one query', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      passwordService.compare.mockResolvedValue(true);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
        include: {
          memberships: {
            where: { isActive: true },
            include: {
              company: true,
              role: true,
            },
          },
        },
      });
    });

    it('should create refresh token in database', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      passwordService.compare.mockResolvedValue(true);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(refreshTokenService.create).toHaveBeenCalledWith(mockUser.id);
    });

    it('should generate token pair with correct parameters', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      passwordService.compare.mockResolvedValue(true);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(tokenService.generateTokenPair).toHaveBeenCalledWith(
        mockUser.id,
        mockUser.email,
        mockRefreshToken.id,
      );
    });

    it('should return user with multiple memberships', async () => {
      const userWithMultipleMemberships = {
        ...mockUser,
        memberships: [
          ...mockUser.memberships,
          {
            id: 'membership-id-2',
            userId: 'user-id-123',
            companyId: 'company-id-2',
            roleId: 'role-id-2',
            isOwner: false,
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            company: {
              id: 'company-id-2',
              name: 'Another Company',
              slug: 'another-company',
              logo: null,
              isActive: true,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
            role: {
              id: 'role-id-2',
              name: 'member',
              description: 'Member role',
              companyId: 'company-id-2',
              isDefault: true,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          },
        ],
      };

      prismaService.user.findUnique.mockResolvedValue(
        userWithMultipleMemberships,
      );
      passwordService.compare.mockResolvedValue(true);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute({
        email: 'test@example.com',
        password: 'password123',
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

      prismaService.user.findUnique.mockResolvedValue(userWithNoMemberships);
      passwordService.compare.mockResolvedValue(true);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result.user.memberships).toHaveLength(0);
    });
  });
});
