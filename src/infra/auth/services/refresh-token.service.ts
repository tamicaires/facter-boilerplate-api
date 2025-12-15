import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma/prisma.service';
import { TokenExpiredException } from '../../../core/exceptions';
import * as crypto from 'crypto';

export interface RefreshTokenData {
  id: string;
  token: string;
}

@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async create(userId: string): Promise<RefreshTokenData> {
    const token = this.generateSecureToken();
    const expiresInDays =
      this.configService.get<number>('jwt.refreshExpiresInDays') || 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    const refreshToken = await this.prisma.refreshToken.create({
      data: {
        token,
        userId,
        expiresAt,
      },
    });

    return {
      id: refreshToken.id,
      token: refreshToken.token,
    };
  }

  async validate(token: string): Promise<{ userId: string; tokenId: string }> {
    const refreshToken = await this.prisma.refreshToken.findUnique({
      where: { token },
    });

    if (!refreshToken) {
      throw new TokenExpiredException();
    }

    if (new Date() > refreshToken.expiresAt) {
      // Token expirado - deletar
      await this.prisma.refreshToken.delete({
        where: { id: refreshToken.id },
      });
      throw new TokenExpiredException();
    }

    return {
      userId: refreshToken.userId,
      tokenId: refreshToken.id,
    };
  }

  async rotate(oldToken: string): Promise<RefreshTokenData> {
    // 1. Validar token antigo
    const { userId } = await this.validate(oldToken);

    // 2. Deletar token antigo (rotação)
    await this.prisma.refreshToken.delete({
      where: { token: oldToken },
    });

    // 3. Criar novo token
    return this.create(userId);
  }

  async revoke(token: string): Promise<void> {
    await this.prisma.refreshToken
      .delete({
        where: { token },
      })
      .catch(() => {
        // Token já não existe, ok
      });
  }

  async revokeAllByUserId(userId: string): Promise<void> {
    await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
  }

  private generateSecureToken(): string {
    return crypto.randomBytes(64).toString('hex');
  }
}
