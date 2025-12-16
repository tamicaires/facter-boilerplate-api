import { Test, TestingModule } from '@nestjs/testing';
import * as crypto from 'crypto';
import { ResetPasswordUseCase } from './reset-password.use-case';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { PasswordService } from '../../../infra/auth/services/password.service';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';
import { BadRequestException } from '../../../core/exceptions';

describe('ResetPasswordUseCase', () => {
  let useCase: ResetPasswordUseCase;
  let prismaService: {
    passwordResetToken: { findUnique: jest.Mock };
    user: { update: jest.Mock };
    $transaction: jest.Mock;
  };
  let passwordService: { hash: jest.Mock };
  let refreshTokenService: { revokeAllByUserId: jest.Mock };

  const plainToken = 'valid-plain-token';
  const hashedToken = crypto
    .createHash('sha256')
    .update(plainToken)
    .digest('hex');

  const mockResetToken = {
    id: 'reset-token-123',
    token: hashedToken,
    userId: 'user-123',
    expiresAt: new Date(Date.now() + 3600000),
    usedAt: null,
  };

  beforeEach(async () => {
    prismaService = {
      passwordResetToken: { findUnique: jest.fn() },
      user: { update: jest.fn() },
      $transaction: jest
        .fn()
        .mockImplementation(
          async (
            callback: (tx: {
              user: { update: jest.Mock };
              passwordResetToken: { update: jest.Mock };
            }) => Promise<void>,
          ) =>
            callback({
              user: { update: jest.fn() },
              passwordResetToken: { update: jest.fn() },
            }),
        ),
    };

    passwordService = { hash: jest.fn().mockResolvedValue('hashed-password') };
    refreshTokenService = { revokeAllByUserId: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ResetPasswordUseCase,
        { provide: PrismaService, useValue: prismaService },
        { provide: PasswordService, useValue: passwordService },
        { provide: RefreshTokenService, useValue: refreshTokenService },
      ],
    }).compile();

    useCase = module.get<ResetPasswordUseCase>(ResetPasswordUseCase);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should reset password successfully', async () => {
      prismaService.passwordResetToken.findUnique.mockResolvedValue(
        mockResetToken,
      );
      prismaService.$transaction.mockResolvedValue(undefined);
      refreshTokenService.revokeAllByUserId.mockResolvedValue(undefined);

      await useCase.execute({ token: plainToken, password: 'NewPassword123' });

      expect(passwordService.hash).toHaveBeenCalledWith('NewPassword123');
      expect(prismaService.$transaction).toHaveBeenCalled();
      expect(refreshTokenService.revokeAllByUserId).toHaveBeenCalledWith(
        mockResetToken.userId,
      );
    });

    it('should throw BadRequestException when token not found', async () => {
      prismaService.passwordResetToken.findUnique.mockResolvedValue(null);

      await expect(
        useCase.execute({ token: 'invalid-token', password: 'NewPassword123' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when token already used', async () => {
      prismaService.passwordResetToken.findUnique.mockResolvedValue({
        ...mockResetToken,
        usedAt: new Date(),
      });

      await expect(
        useCase.execute({ token: plainToken, password: 'NewPassword123' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when token expired', async () => {
      prismaService.passwordResetToken.findUnique.mockResolvedValue({
        ...mockResetToken,
        expiresAt: new Date(Date.now() - 3600000),
      });

      await expect(
        useCase.execute({ token: plainToken, password: 'NewPassword123' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should hash token before searching', async () => {
      prismaService.passwordResetToken.findUnique.mockResolvedValue(
        mockResetToken,
      );
      prismaService.$transaction.mockResolvedValue(undefined);
      refreshTokenService.revokeAllByUserId.mockResolvedValue(undefined);

      await useCase.execute({ token: plainToken, password: 'NewPassword123' });

      expect(prismaService.passwordResetToken.findUnique).toHaveBeenCalledWith({
        where: { token: hashedToken },
      });
    });
  });
});
