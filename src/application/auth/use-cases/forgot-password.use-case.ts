import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import {
  MAIL_SERVICE,
  MailServiceInterface,
} from '../../../infra/mail/mail.interface';
import { ForgotPasswordDto } from '../dto';

interface UserWithEmail {
  id: string;
  name: string;
  email: string;
}

@Injectable()
export class ForgotPasswordUseCase {
  private readonly PASSWORD_RESET_EXPIRATION_HOURS = 1;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(MAIL_SERVICE) private readonly mailService: MailServiceInterface,
    private readonly configService: ConfigService,
  ) {}

  async execute(dto: ForgotPasswordDto): Promise<void> {
    const user = await this.findUserByEmail(dto.email);

    if (!user) {
      return;
    }

    await this.invalidatePreviousTokens(user.id);
    const plainToken = await this.createResetToken(user.id);
    await this.sendResetEmail(user, plainToken);
  }

  private async findUserByEmail(email: string): Promise<UserWithEmail | null> {
    return this.prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    });
  }

  private async invalidatePreviousTokens(userId: string): Promise<void> {
    await this.prisma.passwordResetToken.deleteMany({
      where: { userId },
    });
  }

  private async createResetToken(userId: string): Promise<string> {
    const plainToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = this.hashToken(plainToken);

    const expiresAt = new Date();
    expiresAt.setHours(
      expiresAt.getHours() + this.PASSWORD_RESET_EXPIRATION_HOURS,
    );

    await this.prisma.passwordResetToken.create({
      data: {
        token: hashedToken,
        userId,
        expiresAt,
      },
    });

    return plainToken;
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private async sendResetEmail(
    user: UserWithEmail,
    plainToken: string,
  ): Promise<void> {
    const frontendUrl = this.configService.get<string>('app.frontendUrl');
    const resetUrl = `${frontendUrl}/reset-password?token=${plainToken}`;

    await this.mailService.send({
      to: user.email,
      subject: 'Recuperação de Senha',
      template: 'reset-password',
      context: {
        name: user.name,
        resetUrl,
        expiresIn: '1 hora',
        year: new Date().getFullYear(),
      },
    });
  }
}
