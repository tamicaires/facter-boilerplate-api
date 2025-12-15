import { Test, TestingModule } from '@nestjs/testing';
import { ChangePasswordUseCase } from './change-password.use-case';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { PasswordService } from '../../../infra/auth/services/password.service';
import {
  BadRequestException,
  UserNotFoundException,
} from '../../../core/exceptions';

describe('ChangePasswordUseCase', () => {
  let useCase: ChangePasswordUseCase;
  let prismaService: {
    user: { findUnique: jest.Mock; update: jest.Mock };
  };
  let passwordService: { compare: jest.Mock; hash: jest.Mock };

  const mockUser = {
    id: 'user-123',
    password: 'hashed-current-password',
  };

  beforeEach(async () => {
    prismaService = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };

    passwordService = {
      compare: jest.fn(),
      hash: jest.fn().mockResolvedValue('hashed-new-password'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChangePasswordUseCase,
        { provide: PrismaService, useValue: prismaService },
        { provide: PasswordService, useValue: passwordService },
      ],
    }).compile();

    useCase = module.get<ChangePasswordUseCase>(ChangePasswordUseCase);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should change password successfully', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      passwordService.compare.mockResolvedValue(true);
      prismaService.user.update.mockResolvedValue(mockUser);

      await useCase.execute('user-123', {
        currentPassword: 'current-password',
        newPassword: 'NewPassword123',
      });

      expect(passwordService.compare).toHaveBeenCalledWith(
        'current-password',
        mockUser.password,
      );
      expect(passwordService.hash).toHaveBeenCalledWith('NewPassword123');
      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: { password: 'hashed-new-password' },
      });
    });

    it('should throw UserNotFoundException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        useCase.execute('nonexistent-user', {
          currentPassword: 'password',
          newPassword: 'NewPassword123',
        }),
      ).rejects.toThrow(UserNotFoundException);
    });

    it('should throw BadRequestException when current password is incorrect', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      passwordService.compare.mockResolvedValue(false);

      await expect(
        useCase.execute('user-123', {
          currentPassword: 'wrong-password',
          newPassword: 'NewPassword123',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should not update password when current password is incorrect', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      passwordService.compare.mockResolvedValue(false);

      await expect(
        useCase.execute('user-123', {
          currentPassword: 'wrong-password',
          newPassword: 'NewPassword123',
        }),
      ).rejects.toThrow();

      expect(prismaService.user.update).not.toHaveBeenCalled();
    });

    it('should select only id and password from user', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      passwordService.compare.mockResolvedValue(true);
      prismaService.user.update.mockResolvedValue(mockUser);

      await useCase.execute('user-123', {
        currentPassword: 'current-password',
        newPassword: 'NewPassword123',
      });

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        select: { id: true, password: true },
      });
    });
  });
});
