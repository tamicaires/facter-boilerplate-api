import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { PasswordService } from '../../../infra/auth/services/password.service';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';
import { BadRequestException } from '../../../core/exceptions';
import { ResetPasswordDto } from '../dto';

interface ResetTokenData {
  id: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

@Injectable()
export class ResetPasswordUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  async execute(dto: ResetPasswordDto): Promise<void> {
    const resetToken = await this.findAndValidateToken(dto.token);
    const hashedPassword = await this.prepareNewPassword(dto.password);
    await this.updatePasswordAndMarkTokenUsed(resetToken, hashedPassword);
    await this.revokeAllRefreshTokens(resetToken.userId);
  }

  private async findAndValidateToken(token: string): Promise<ResetTokenData> {
    const hashedToken = this.hashToken(token);

    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { token: hashedToken },
    });

    if (!resetToken) {
      throw new BadRequestException('Token inválido ou expirado');
    }

    if (resetToken.usedAt) {
      throw new BadRequestException('Token já foi utilizado');
    }

    if (new Date() > resetToken.expiresAt) {
      throw new BadRequestException('Token expirado');
    }

    return resetToken;
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private async prepareNewPassword(password: string): Promise<string> {
    return this.passwordService.hash(password);
  }

  private async updatePasswordAndMarkTokenUsed(
    resetToken: ResetTokenData,
    hashedPassword: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: resetToken.userId },
        data: { password: hashedPassword },
      });

      await tx.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { usedAt: new Date() },
      });
    });
  }

  private async revokeAllRefreshTokens(userId: string): Promise<void> {
    await this.refreshTokenService.revokeAllByUserId(userId);
  }
}
