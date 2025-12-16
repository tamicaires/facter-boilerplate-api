import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { TokenService } from '../../../infra/auth/services/token.service';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';
import { SwitchCompanyDto } from '../dto/switch-company.dto';
import {
  TokenResponseDto,
  UserResponseDto,
  MembershipDto,
} from '../dto/token-response.dto';

interface MembershipWithDetails {
  id: string;
  companyId: string;
  isOwner: boolean;
  company: { name: string; slug: string };
  role: { name: string };
}

interface UserWithMemberships {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  memberships: MembershipWithDetails[];
}

@Injectable()
export class SwitchCompanyUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  async execute(
    dto: SwitchCompanyDto,
    userId: string,
  ): Promise<TokenResponseDto> {
    const user = await this.fetchUserWithMemberships(userId);
    this.validateUserExists(user);
    this.validateAccessToCompany(user, dto.companyId);

    const tokens = await this.generateNewTokens(user);
    return this.buildResponse(user, tokens);
  }

  private async fetchUserWithMemberships(
    userId: string,
  ): Promise<UserWithMemberships | null> {
    return this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          where: { isActive: true },
          include: {
            company: true,
            role: true,
          },
        },
      },
    });
  }

  private validateUserExists(
    user: UserWithMemberships | null,
  ): asserts user is UserWithMemberships {
    if (!user) {
      throw new ForbiddenException('Usuário não encontrado');
    }
  }

  private validateAccessToCompany(
    user: UserWithMemberships,
    companyId: string,
  ): void {
    const hasMembership = user.memberships.some(
      (m) => m.companyId === companyId,
    );

    if (!hasMembership) {
      throw new ForbiddenException('Você não tem acesso a esta empresa');
    }
  }

  private async generateNewTokens(user: UserWithMemberships): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  }> {
    const { id: refreshTokenId, token: refreshTokenValue } =
      await this.refreshTokenService.create(user.id);

    const tokenPair = await this.tokenService.generateTokenPair(
      user.id,
      user.email,
      refreshTokenId,
    );

    return {
      accessToken: tokenPair.accessToken,
      refreshToken: refreshTokenValue,
      expiresIn: tokenPair.expiresIn,
    };
  }

  private buildResponse(
    user: UserWithMemberships,
    tokens: { accessToken: string; refreshToken: string; expiresIn: number },
  ): TokenResponseDto {
    const memberships: MembershipDto[] = user.memberships.map((m) => ({
      id: m.id,
      companyId: m.companyId,
      companyName: m.company.name,
      role: m.role.name,
      isOwner: m.isOwner,
    }));

    const userResponse: UserResponseDto = {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      memberships,
    };

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      user: userResponse,
    };
  }
}
