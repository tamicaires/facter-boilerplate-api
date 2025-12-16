import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import { LoginUseCase } from './use-cases/login.use-case';
import { RegisterUseCase } from './use-cases/register.use-case';
import { RefreshTokenUseCase } from './use-cases/refresh-token.use-case';
import { LogoutUseCase } from './use-cases/logout.use-case';
import { GetMeUseCase } from './use-cases/get-me.use-case';
import { ForgotPasswordUseCase } from './use-cases/forgot-password.use-case';
import { ResetPasswordUseCase } from './use-cases/reset-password.use-case';
import { ChangePasswordUseCase } from './use-cases/change-password.use-case';
import { SwitchCompanyUseCase } from './use-cases/switch-company.use-case';
import {
  GetPermissionsUseCase,
  PermissionsResponseDto,
} from './use-cases/get-permissions.use-case';
import { CompanyGuard } from '../../infra/http/guards/company.guard';
import { CurrentCompany } from '../../infra/http/decorators/current-company.decorator';
import { CompanyContext } from '../company/services/company.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';
import { SwitchCompanyDto } from './dto/switch-company.dto';
import {
  ForgotPasswordDto,
  ResetPasswordDto,
  ChangePasswordDto,
} from './dto/password.dto';
import { TokenResponseDto, UserResponseDto } from './dto/token-response.dto';
import { JwtAuthGuard } from '../../infra/auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../infra/auth/decorators/current-user.decorator';
import { Cookies } from '../../infra/http/decorators/cookies.decorator';
import {
  setAuthCookies,
  clearAuthCookies,
  COOKIE_NAMES,
} from '../../infra/http/utils/cookie.utils';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly registerUseCase: RegisterUseCase,
    private readonly refreshTokenUseCase: RefreshTokenUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly getMeUseCase: GetMeUseCase,
    private readonly forgotPasswordUseCase: ForgotPasswordUseCase,
    private readonly resetPasswordUseCase: ResetPasswordUseCase,
    private readonly changePasswordUseCase: ChangePasswordUseCase,
    private readonly switchCompanyUseCase: SwitchCompanyUseCase,
    private readonly getPermissionsUseCase: GetPermissionsUseCase,
  ) {}

  @Post('login')
  @Throttle({ auth: {} })
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TokenResponseDto> {
    const result = await this.loginUseCase.execute(dto);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return result;
  }

  @Post('register')
  @Throttle({ auth: {} })
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TokenResponseDto> {
    const result = await this.registerUseCase.execute(dto);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return result;
  }

  @Post('refresh')
  @SkipThrottle()
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Cookies(COOKIE_NAMES.REFRESH_TOKEN) cookieRefreshToken: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TokenResponseDto> {
    const refreshToken = cookieRefreshToken || dto.refreshToken;
    const result = await this.refreshTokenUseCase.execute({ refreshToken });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return result;
  }

  @Post('logout')
  @SkipThrottle()
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async logout(
    @Body() dto: LogoutDto,
    @Cookies(COOKIE_NAMES.REFRESH_TOKEN) cookieRefreshToken: string | undefined,
    @CurrentUser('id') userId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const refreshToken = cookieRefreshToken || dto.refreshToken;
    await this.logoutUseCase.execute({ refreshToken }, userId);
    clearAuthCookies(res);
  }

  @Get('me')
  @SkipThrottle()
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser('id') userId: string): Promise<UserResponseDto> {
    return this.getMeUseCase.execute(userId);
  }

  @Post('forgot-password')
  @Throttle({ 'forgot-password': {} })
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
  ): Promise<{ message: string }> {
    await this.forgotPasswordUseCase.execute(dto);
    return {
      message: 'Se o email existir, você receberá instruções para recuperação',
    };
  }

  @Post('reset-password')
  @Throttle({ auth: {} })
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body() dto: ResetPasswordDto,
  ): Promise<{ message: string }> {
    await this.resetPasswordUseCase.execute(dto);
    return { message: 'Senha alterada com sucesso' };
  }

  @Post('change-password')
  @SkipThrottle()
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentUser('id') userId: string,
  ): Promise<{ message: string }> {
    await this.changePasswordUseCase.execute(userId, dto);
    return { message: 'Senha alterada com sucesso' };
  }

  @Post('switch-company')
  @SkipThrottle()
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async switchCompany(
    @Body() dto: SwitchCompanyDto,
    @CurrentUser('id') userId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TokenResponseDto> {
    const result = await this.switchCompanyUseCase.execute(dto, userId);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return result;
  }

  @Get('permissions')
  @SkipThrottle()
  @UseGuards(JwtAuthGuard, CompanyGuard)
  async getPermissions(
    @CurrentCompany() company: CompanyContext,
  ): Promise<PermissionsResponseDto> {
    return this.getPermissionsUseCase.execute(company);
  }
}
