import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string; // token id para revogação
  type: 'refresh';
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number; // seconds
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async generateAccessToken(userId: string, email: string): Promise<string> {
    const payload: AccessTokenPayload = {
      sub: userId,
      email,
      type: 'access',
    };

    const secret = this.configService.get<string>('jwt.secret') || 'secret';
    const expiresIn = this.configService.get<string>('jwt.expiresIn') || '15m';

    return this.jwtService.signAsync(payload, {
      secret,
      expiresIn: expiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
    });
  }

  async generateRefreshToken(userId: string, tokenId: string): Promise<string> {
    const payload: RefreshTokenPayload = {
      sub: userId,
      jti: tokenId,
      type: 'refresh',
    };

    const secret =
      this.configService.get<string>('jwt.refreshSecret') || 'refresh-secret';
    const expiresInDays =
      this.configService.get<number>('jwt.refreshExpiresInDays') || 7;

    return this.jwtService.signAsync(payload, {
      secret,
      expiresIn: `${expiresInDays}d` as `${number}d`,
    });
  }

  async generateTokenPair(
    userId: string,
    email: string,
    refreshTokenId: string,
  ): Promise<TokenPair> {
    const [accessToken, refreshToken] = await Promise.all([
      this.generateAccessToken(userId, email),
      this.generateRefreshToken(userId, refreshTokenId),
    ]);

    const expiresIn = this.getExpiresInSeconds(
      this.configService.get<string>('jwt.expiresIn') || '15m',
    );

    return {
      accessToken,
      refreshToken,
      expiresIn,
    };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
    try {
      const secret = this.configService.get<string>('jwt.secret') || 'secret';
      const payload = await this.jwtService.verifyAsync<AccessTokenPayload>(
        token,
        { secret },
      );

      if (payload.type !== 'access') {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }

  async verifyRefreshToken(token: string): Promise<RefreshTokenPayload | null> {
    try {
      const secret =
        this.configService.get<string>('jwt.refreshSecret') || 'refresh-secret';
      const payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        token,
        { secret },
      );

      if (payload.type !== 'refresh') {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }

  private getExpiresInSeconds(expiresIn: string): number {
    const match = expiresIn.match(/^(\d+)([smhd])$/);
    if (!match) return 900; // default 15 minutes

    const value = parseInt(match[1], 10);
    const unit = match[2];

    const multipliers: Record<string, number> = {
      s: 1,
      m: 60,
      h: 3600,
      d: 86400,
    };

    return value * (multipliers[unit] || 60);
  }
}
