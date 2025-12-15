import { Injectable } from '@nestjs/common';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';
import { LogoutDto } from '../dto/logout.dto';

@Injectable()
export class LogoutUseCase {
  constructor(private readonly refreshTokenService: RefreshTokenService) {}

  async execute(dto: LogoutDto, userId: string): Promise<void> {
    if (dto.refreshToken) {
      await this.revokeSpecificToken(dto.refreshToken);
    } else {
      await this.revokeAllUserTokens(userId);
    }
  }

  private async revokeSpecificToken(token: string): Promise<void> {
    await this.refreshTokenService.revoke(token);
  }

  private async revokeAllUserTokens(userId: string): Promise<void> {
    await this.refreshTokenService.revokeAllByUserId(userId);
  }
}
