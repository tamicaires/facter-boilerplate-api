import { Test, TestingModule } from '@nestjs/testing';
import { RegisterUseCase } from './register.use-case';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { PasswordService } from '../../../infra/auth/services/password.service';
import { TokenService } from '../../../infra/auth/services/token.service';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';
import {
  UserAlreadyExistsException,
  CompanySlugExistsException,
} from '../../../core/exceptions';

describe('RegisterUseCase', () => {
  let useCase: RegisterUseCase;
  let prismaService: {
    user: { findUnique: jest.Mock };
    company: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };
  let passwordService: { hash: jest.Mock };
  let tokenService: { generateTokenPair: jest.Mock };
  let refreshTokenService: { create: jest.Mock };

  const mockRegisterDto = {
    user: {
      email: 'new@example.com',
      password: 'password123',
      name: 'New User',
    },
    company: {
      name: 'New Company',
      slug: 'new-company',
    },
  };

  const mockTransactionResult = {
    user: {
      id: 'user-id-123',
      email: 'new@example.com',
      name: 'New User',
      avatar: null,
    },
    company: {
      id: 'company-id-123',
      name: 'New Company',
    },
    membership: {
      id: 'membership-id-123',
    },
    ownerRole: {
      name: 'owner',
    },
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
      user: { findUnique: jest.fn() },
      company: { findUnique: jest.fn() },
      $transaction: jest.fn(),
    };

    passwordService = { hash: jest.fn() };
    tokenService = { generateTokenPair: jest.fn() };
    refreshTokenService = { create: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterUseCase,
        { provide: PrismaService, useValue: prismaService },
        { provide: PasswordService, useValue: passwordService },
        { provide: TokenService, useValue: tokenService },
        { provide: RefreshTokenService, useValue: refreshTokenService },
      ],
    }).compile();

    useCase = module.get<RegisterUseCase>(RegisterUseCase);
  });

  describe('execute', () => {
    it('should register successfully and return tokens with user data', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue(null);
      prismaService.$transaction.mockResolvedValue(mockTransactionResult);
      passwordService.hash.mockResolvedValue('hashed-password');
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      const result = await useCase.execute(mockRegisterDto);

      expect(result).toEqual({
        accessToken: mockTokenPair.accessToken,
        refreshToken: mockRefreshToken.token,
        expiresIn: mockTokenPair.expiresIn,
        user: {
          id: mockTransactionResult.user.id,
          email: mockTransactionResult.user.email,
          name: mockTransactionResult.user.name,
          avatar: mockTransactionResult.user.avatar,
          memberships: [
            {
              id: mockTransactionResult.membership.id,
              companyId: mockTransactionResult.company.id,
              companyName: mockTransactionResult.company.name,
              role: 'owner',
              isOwner: true,
            },
          ],
        },
      });
    });

    it('should throw UserAlreadyExistsException when email exists', async () => {
      prismaService.user.findUnique.mockResolvedValue({ id: 'existing-user' });

      await expect(useCase.execute(mockRegisterDto)).rejects.toThrow(
        UserAlreadyExistsException,
      );

      expect(prismaService.$transaction).not.toHaveBeenCalled();
    });

    it('should throw CompanySlugExistsException when slug exists', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue({
        id: 'existing-company',
      });

      await expect(useCase.execute(mockRegisterDto)).rejects.toThrow(
        CompanySlugExistsException,
      );

      expect(prismaService.$transaction).not.toHaveBeenCalled();
    });

    it('should generate slug when not provided', async () => {
      const dtoWithoutSlug = {
        user: mockRegisterDto.user,
        company: { name: 'Minha Empresa Legal' },
      };

      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue(null);
      prismaService.$transaction.mockResolvedValue(mockTransactionResult);
      passwordService.hash.mockResolvedValue('hashed-password');
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute(dtoWithoutSlug);

      expect(prismaService.company.findUnique).toHaveBeenCalledWith({
        where: { slug: 'minha-empresa-legal' },
      });
    });

    it('should hash password before creating user', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue(null);
      prismaService.$transaction.mockResolvedValue(mockTransactionResult);
      passwordService.hash.mockResolvedValue('hashed-password');
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute(mockRegisterDto);

      expect(passwordService.hash).toHaveBeenCalledWith('password123');
    });

    it('should create refresh token after transaction', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue(null);
      prismaService.$transaction.mockResolvedValue(mockTransactionResult);
      passwordService.hash.mockResolvedValue('hashed-password');
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute(mockRegisterDto);

      expect(refreshTokenService.create).toHaveBeenCalledWith(
        mockTransactionResult.user.id,
      );
    });

    it('should generate token pair with correct parameters', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue(null);
      prismaService.$transaction.mockResolvedValue(mockTransactionResult);
      passwordService.hash.mockResolvedValue('hashed-password');
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute(mockRegisterDto);

      expect(tokenService.generateTokenPair).toHaveBeenCalledWith(
        mockTransactionResult.user.id,
        mockTransactionResult.user.email,
        mockRefreshToken.id,
      );
    });

    it('should use transaction for atomicity', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue(null);
      prismaService.$transaction.mockResolvedValue(mockTransactionResult);
      passwordService.hash.mockResolvedValue('hashed-password');
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute(mockRegisterDto);

      expect(prismaService.$transaction).toHaveBeenCalled();
    });
  });

  describe('generateSlug', () => {
    it('should generate slug from company name', async () => {
      const dto = {
        user: mockRegisterDto.user,
        company: { name: 'Test Company' },
      };

      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue(null);
      prismaService.$transaction.mockResolvedValue(mockTransactionResult);
      passwordService.hash.mockResolvedValue('hashed-password');
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute(dto);

      expect(prismaService.company.findUnique).toHaveBeenCalledWith({
        where: { slug: 'test-company' },
      });
    });

    it('should remove accents from slug', async () => {
      const dto = {
        user: mockRegisterDto.user,
        company: { name: 'Café São Paulo' },
      };

      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue(null);
      prismaService.$transaction.mockResolvedValue(mockTransactionResult);
      passwordService.hash.mockResolvedValue('hashed-password');
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute(dto);

      expect(prismaService.company.findUnique).toHaveBeenCalledWith({
        where: { slug: 'cafe-sao-paulo' },
      });
    });

    it('should handle special characters in slug', async () => {
      const dto = {
        user: mockRegisterDto.user,
        company: { name: 'Company @#$ Name!' },
      };

      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.company.findUnique.mockResolvedValue(null);
      prismaService.$transaction.mockResolvedValue(mockTransactionResult);
      passwordService.hash.mockResolvedValue('hashed-password');
      refreshTokenService.create.mockResolvedValue(mockRefreshToken);
      tokenService.generateTokenPair.mockResolvedValue(mockTokenPair);

      await useCase.execute(dto);

      expect(prismaService.company.findUnique).toHaveBeenCalledWith({
        where: { slug: 'company-name' },
      });
    });
  });
});
