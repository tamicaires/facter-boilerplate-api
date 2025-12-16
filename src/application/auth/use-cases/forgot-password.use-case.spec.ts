import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ForgotPasswordUseCase } from './forgot-password.use-case';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import {
  MAIL_SERVICE,
  SendMailOptions,
} from '../../../infra/mail/mail.interface';

describe('ForgotPasswordUseCase', () => {
  let useCase: ForgotPasswordUseCase;
  let prismaService: {
    user: { findUnique: jest.Mock };
    passwordResetToken: { deleteMany: jest.Mock; create: jest.Mock };
  };
  let mailService: { send: jest.Mock };
  let configService: { get: jest.Mock };

  const mockUser = {
    id: 'user-123',
    name: 'John Doe',
    email: 'john@example.com',
  };

  beforeEach(async () => {
    prismaService = {
      user: { findUnique: jest.fn() },
      passwordResetToken: { deleteMany: jest.fn(), create: jest.fn() },
    };

    mailService = { send: jest.fn() };

    configService = {
      get: jest.fn().mockReturnValue('http://localhost:3000'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ForgotPasswordUseCase,
        { provide: PrismaService, useValue: prismaService },
        { provide: MAIL_SERVICE, useValue: mailService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    useCase = module.get<ForgotPasswordUseCase>(ForgotPasswordUseCase);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should send reset email when user exists', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      prismaService.passwordResetToken.deleteMany.mockResolvedValue({
        count: 0,
      });
      prismaService.passwordResetToken.create.mockResolvedValue({
        id: 'token-123',
      });
      mailService.send.mockResolvedValue(undefined);

      await useCase.execute({ email: 'john@example.com' });

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'john@example.com' },
        select: { id: true, name: true, email: true },
      });
      expect(prismaService.passwordResetToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: mockUser.id },
      });
      expect(prismaService.passwordResetToken.create).toHaveBeenCalled();
      expect(mailService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: mockUser.email,
          subject: 'Recuperação de Senha',
          template: 'reset-password',
        }),
      );
    });

    it('should not throw when user does not exist', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        useCase.execute({ email: 'nonexistent@example.com' }),
      ).resolves.not.toThrow();

      expect(prismaService.passwordResetToken.create).not.toHaveBeenCalled();
      expect(mailService.send).not.toHaveBeenCalled();
    });

    it('should invalidate previous tokens before creating new one', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      prismaService.passwordResetToken.deleteMany.mockResolvedValue({
        count: 2,
      });
      prismaService.passwordResetToken.create.mockResolvedValue({
        id: 'new-token',
      });
      mailService.send.mockResolvedValue(undefined);

      await useCase.execute({ email: 'john@example.com' });

      expect(prismaService.passwordResetToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: mockUser.id },
      });
    });

    it('should include correct context in email', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      prismaService.passwordResetToken.deleteMany.mockResolvedValue({
        count: 0,
      });
      prismaService.passwordResetToken.create.mockResolvedValue({
        id: 'token-123',
      });
      mailService.send.mockResolvedValue(undefined);

      await useCase.execute({ email: 'john@example.com' });

      expect(mailService.send).toHaveBeenCalled();
      const calls = mailService.send.mock.calls as [[SendMailOptions]];
      const sendCall = calls[0][0];
      const context = sendCall.context as {
        name: string;
        expiresIn: string;
        year: number;
        resetUrl: string;
      };
      expect(context.name).toBe(mockUser.name);
      expect(context.expiresIn).toBe('1 hora');
      expect(context.year).toBe(new Date().getFullYear());
      expect(context.resetUrl).toContain('http://localhost:3000');
    });
  });
});
