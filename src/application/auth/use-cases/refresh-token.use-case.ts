import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { TokenService } from '../../../infra/auth/services/token.service';
import {
  RefreshTokenService,
  RefreshTokenData,
} from '../../../infra/auth/services/refresh-token.service';
import { TokenExpiredException } from '../../../core/exceptions';
import { RefreshTokenDto } from '../dto/refresh-token.dto';
import {
  TokenResponseDto,
  UserResponseDto,
  MembershipDto,
} from '../dto/token-response.dto';

interface UserWithMemberships {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  isActive: boolean;
  memberships: Array<{
    id: string;
    companyId: string;
    isOwner: boolean;
    company: { name: string };
    role: { name: string };
  }>;
}

@Injectable()
export class RefreshTokenUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  async execute(dto: RefreshTokenDto): Promise<TokenResponseDto> {
    const newToken = await this.rotateToken(dto.refreshToken);
    const user = await this.fetchUserWithMemberships(newToken.id);
    await this.validateUserIsActive(user, newToken.token);
    return this.buildTokenResponse(user, newToken);
  }

  private async rotateToken(oldToken: string): Promise<RefreshTokenData> {
    return this.refreshTokenService.rotate(oldToken);
  }

  private async fetchUserWithMemberships(
    refreshTokenId: string,
  ): Promise<UserWithMemberships> {
    const refreshToken = await this.prisma.refreshToken.findUnique({
      where: { id: refreshTokenId },
      include: {
        user: {
          include: {
            memberships: {
              where: { isActive: true },
              include: {
                company: true,
                role: true,
              },
            },
          },
        },
      },
    });

    if (!refreshToken || !refreshToken.user) {
      throw new TokenExpiredException();
    }

    return refreshToken.user;
  }

  private async validateUserIsActive(
    user: UserWithMemberships,
    newToken: string,
  ): Promise<void> {
    if (!user.isActive) {
      await this.refreshTokenService.revoke(newToken);
      throw new TokenExpiredException();
    }
  }

  private async buildTokenResponse(
    user: UserWithMemberships,
    newToken: RefreshTokenData,
  ): Promise<TokenResponseDto> {
    const tokenPair = await this.tokenService.generateTokenPair(
      user.id,
      user.email,
      newToken.id,
    );

    const memberships = this.mapMemberships(user.memberships);
    const userResponse = this.buildUserResponse(user, memberships);

    return {
      accessToken: tokenPair.accessToken,
      refreshToken: newToken.token,
      expiresIn: tokenPair.expiresIn,
      user: userResponse,
    };
  }

  private mapMemberships(
    memberships: UserWithMemberships['memberships'],
  ): MembershipDto[] {
    return memberships.map((m) => ({
      id: m.id,
      companyId: m.companyId,
      companyName: m.company.name,
      role: m.role.name,
      isOwner: m.isOwner,
    }));
  }

  private buildUserResponse(
    user: UserWithMemberships,
    memberships: MembershipDto[],
  ): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      memberships,
    };
  }
}
