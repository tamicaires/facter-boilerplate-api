import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { PasswordService } from '../../../infra/auth/services/password.service';
import { TokenService } from '../../../infra/auth/services/token.service';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';
import {
  UserAlreadyExistsException,
  CompanySlugExistsException,
} from '../../../core/exceptions';
import { RegisterDto } from '../dto/register.dto';
import {
  TokenResponseDto,
  UserResponseDto,
  MembershipDto,
} from '../dto/token-response.dto';

interface TransactionResult {
  user: { id: string; email: string; name: string; avatar: string | null };
  company: { id: string; name: string };
  membership: { id: string };
  ownerRole: { name: string };
}

@Injectable()
export class RegisterUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  async execute(dto: RegisterDto): Promise<TokenResponseDto> {
    await this.validateEmailNotExists(dto.user.email);

    const slug = dto.company.slug || this.generateSlug(dto.company.name);
    await this.validateSlugNotExists(slug);

    const hashedPassword = await this.passwordService.hash(dto.user.password);
    const result = await this.createUserWithCompany(dto, hashedPassword, slug);

    return this.buildTokenResponse(result);
  }

  private async validateEmailNotExists(email: string): Promise<void> {
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new UserAlreadyExistsException();
    }
  }

  private async validateSlugNotExists(slug: string): Promise<void> {
    const existingCompany = await this.prisma.company.findUnique({
      where: { slug },
    });

    if (existingCompany) {
      throw new CompanySlugExistsException();
    }
  }

  private async createUserWithCompany(
    dto: RegisterDto,
    hashedPassword: string,
    slug: string,
  ): Promise<TransactionResult> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: dto.user.email,
          password: hashedPassword,
          name: dto.user.name,
        },
      });

      const company = await tx.company.create({
        data: {
          name: dto.company.name,
          slug,
        },
      });

      const manageAllPermission = await tx.permission.findFirst({
        where: { action: 'manage', subject: 'all' },
      });

      const ownerRole = await tx.role.create({
        data: {
          name: 'owner',
          description: 'Proprietário da empresa',
          companyId: company.id,
          isDefault: false,
          permissions: manageAllPermission
            ? { create: { permissionId: manageAllPermission.id } }
            : undefined,
        },
      });

      const membership = await tx.membership.create({
        data: {
          userId: user.id,
          companyId: company.id,
          roleId: ownerRole.id,
          isOwner: true,
        },
      });

      return { user, company, membership, ownerRole };
    });
  }

  private async buildTokenResponse(
    result: TransactionResult,
  ): Promise<TokenResponseDto> {
    const { id: refreshTokenId, token: refreshTokenValue } =
      await this.refreshTokenService.create(result.user.id);

    const tokenPair = await this.tokenService.generateTokenPair(
      result.user.id,
      result.user.email,
      refreshTokenId,
    );

    const memberships: MembershipDto[] = [
      {
        id: result.membership.id,
        companyId: result.company.id,
        companyName: result.company.name,
        role: result.ownerRole.name,
        isOwner: true,
      },
    ];

    const userResponse: UserResponseDto = {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      avatar: result.user.avatar,
      memberships,
    };

    return {
      accessToken: tokenPair.accessToken,
      refreshToken: refreshTokenValue,
      expiresIn: tokenPair.expiresIn,
      user: userResponse,
    };
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
}
