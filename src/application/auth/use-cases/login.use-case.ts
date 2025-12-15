import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { PasswordService } from '../../../infra/auth/services/password.service';
import { TokenService } from '../../../infra/auth/services/token.service';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';
import { InvalidCredentialsException } from '../../../core/exceptions';
import { LoginDto } from '../dto/login.dto';
import {
  TokenResponseDto,
  UserResponseDto,
  MembershipDto,
} from '../dto/token-response.dto';

@Injectable()
export class LoginUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  async execute(dto: LoginDto): Promise<TokenResponseDto> {
    // 1. Buscar usuário com memberships em UMA query
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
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

    // 2. Verificar se usuário existe
    if (!user) {
      throw new InvalidCredentialsException();
    }

    // 3. Verificar se usuário está ativo
    if (!user.isActive) {
      throw new InvalidCredentialsException();
    }

    // 4. Verificar senha
    const isPasswordValid = await this.passwordService.compare(
      dto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new InvalidCredentialsException();
    }

    // 5. Criar refresh token no banco
    const { id: refreshTokenId, token: refreshTokenValue } =
      await this.refreshTokenService.create(user.id);

    // 6. Gerar par de tokens
    const tokenPair = await this.tokenService.generateTokenPair(
      user.id,
      user.email,
      refreshTokenId,
    );

    // 7. Mapear memberships
    const memberships: MembershipDto[] = user.memberships.map((m) => ({
      id: m.id,
      companyId: m.companyId,
      companyName: m.company.name,
      role: m.role.name,
      isOwner: m.isOwner,
    }));

    // 8. Montar response
    const userResponse: UserResponseDto = {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      memberships,
    };

    return {
      accessToken: tokenPair.accessToken,
      refreshToken: refreshTokenValue,
      expiresIn: tokenPair.expiresIn,
      user: userResponse,
    };
  }
}
