import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { SwitchCompanyUseCase } from './switch-company.use-case';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { TokenService } from '../../../infra/auth/services/token.service';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';

describe('SwitchCompanyUseCase', () => {
  let useCase: SwitchCompanyUseCase;
  let prismaService: {
    user: { findUnique: jest.Mock };
  };
  let tokenService: { generateTokenPair: jest.Mock };
  let refreshTokenService: { create: jest.Mock };

  const mockUser = {
    id: 'user-123',
    email: 'test@example.com',
    name: 'Test User',
    avatar: null,
    memberships: [
      {
        id: 'membership-1',
        companyId: 'company-1',
        isOwner: true,
        company: { name: 'Company One', slug: 'company-one' },
        role: { name: 'owner' },
      },
      {
        id: 'membership-2',
        companyId: 'company-2',
        isOwner: false,
        company: { name: 'Company Two', slug: 'company-two' },
        role: { name: 'admin' },
      },
    ],
  };

  const mockTokenPair = {
    accessToken: 'new-access-token',
    expiresIn: 900,
  };

  const mockRefreshToken = {
    id: 'refresh-token-id',
    token: 'new-refresh-token',
  };

  beforeEach(async () => {
    prismaService = {
      user: { findUnique: jest.fn() },
    };

    tokenService = {
      generateTokenPair: jest.fn(),
    };

    refreshTokenService = {
      create: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SwitchCompanyUseCase,
        { provide: PrismaService, useValue: prismaService },
        { provide: TokenService, useValue: tokenService },
        { provide: RefreshTokenService, useValue: refreshTokenService },
      ],
    }).compile();

    useCase = module.get<SwitchCompanyUseCase>(SwitchCompanyUseCase);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should switch company successfully', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute(
        { companyId: 'company-2' },
        'user-123',
      );

      expect(result.accessToken).toBe('new-access-token');
      expect(result.refreshToken).toBe('new-refresh-token');
      expect(result.expiresIn).toBe(900);
      expect(result.user.id).toBe('user-123');
      expect(result.user.memberships).toHaveLength(2);
    });

    it('should throw ForbiddenException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        useCase.execute({ companyId: 'company-1' }, 'nonexistent'),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        useCase.execute({ companyId: 'company-1' }, 'nonexistent'),
      ).rejects.toThrow('Usuário não encontrado');
    });

    it('should throw ForbiddenException when user has no access to company', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        useCase.execute({ companyId: 'company-999' }, 'user-123'),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        useCase.execute({ companyId: 'company-999' }, 'user-123'),
      ).rejects.toThrow('Você não tem acesso a esta empresa');
    });

    it('should generate new tokens when switching', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute({ companyId: 'company-1' }, 'user-123');

      expect(refreshTokenService.create).toHaveBeenCalledWith('user-123');
      expect(tokenService.generateTokenPair).toHaveBeenCalledWith(
        'user-123',
        'test@example.com',
        'refresh-token-id',
      );
    });

    it('should return all user memberships in response', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute(
        { companyId: 'company-1' },
        'user-123',
      );

      expect(result.user.memberships).toEqual([
        {
          id: 'membership-1',
          companyId: 'company-1',
          companyName: 'Company One',
          role: 'owner',
          isOwner: true,
        },
        {
          id: 'membership-2',
          companyId: 'company-2',
          companyName: 'Company Two',
          role: 'admin',
          isOwner: false,
        },
      ]);
    });

    it('should only consider active memberships', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute({ companyId: 'company-1' }, 'user-123');

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-123' },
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
  });
});
