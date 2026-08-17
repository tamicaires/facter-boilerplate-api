import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { SkipThrottle } from '@nestjs/throttler';
import { HubService, HubAuthGuard, CurrentUser, HubToken } from '../../infra/hub';
import { HubRequestUser, EntitlementsResponse } from '../../infra/hub/types/hub.types';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};

@Controller('auth')
export class AuthController {
  constructor(
    private readonly hubService: HubService,
    private readonly configService: ConfigService,
  ) {}

  @Get('login')
  @SkipThrottle()
  getLoginUrl(@Query('redirect') redirect?: string): { url: string } {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL');
    const redirectUri = `${frontendUrl}/callback`;
    const state = redirect ? Buffer.from(redirect).toString('base64') : undefined;

    return {
      url: this.hubService.getAuthorizationUrl(redirectUri, state),
    };
  }

  @Post('callback')
  @SkipThrottle()
  @HttpCode(HttpStatus.OK)
  async handleCallback(
    @Body() body: { code: string; state?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const { code, state } = body;

    if (!code) {
      throw new BadRequestException('Authorization code is required');
    }

    const frontendUrl = this.configService.get<string>('FRONTEND_URL');
    const redirectUri = `${frontendUrl}/callback`;

    const tokens = await this.hubService.exchangeCode(code, redirectUri);

    if (!tokens) {
      throw new BadRequestException('Failed to exchange authorization code');
    }

    res.cookie('hub_access_token', tokens.accessToken, {
      ...COOKIE_OPTIONS,
      maxAge: tokens.expiresIn * 1000,
    });

    res.cookie('hub_refresh_token', tokens.refreshToken, {
      ...COOKIE_OPTIONS,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    });

    const redirectPath = state
      ? Buffer.from(state, 'base64').toString('utf-8')
      : '/dashboard';

    return {
      success: true,
      expiresIn: tokens.expiresIn,
      redirect: redirectPath,
    };
  }

  @Post('refresh')
  @SkipThrottle()
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body() body: { refreshToken?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = body.refreshToken || res.req.cookies?.['hub_refresh_token'];

    if (!refreshToken) {
      throw new BadRequestException('Refresh token is required');
    }

    const tokens = await this.hubService.refreshTokens(refreshToken);

    if (!tokens) {
      res.clearCookie('hub_access_token');
      res.clearCookie('hub_refresh_token');
      throw new BadRequestException('Failed to refresh tokens');
    }

    res.cookie('hub_access_token', tokens.accessToken, {
      ...COOKIE_OPTIONS,
      maxAge: tokens.expiresIn * 1000,
    });

    res.cookie('hub_refresh_token', tokens.refreshToken, {
      ...COOKIE_OPTIONS,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return {
      success: true,
      expiresIn: tokens.expiresIn,
    };
  }

  @Post('logout')
  @SkipThrottle()
  @HttpCode(HttpStatus.OK)
  @UseGuards(HubAuthGuard)
  async logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('hub_access_token');
    res.clearCookie('hub_refresh_token');
    res.clearCookie('company_id');

    const frontendUrl = this.configService.get<string>('FRONTEND_URL');

    return {
      success: true,
      logoutUrl: this.hubService.getLogoutUrl(frontendUrl!),
    };
  }

  @Get('me')
  @SkipThrottle()
  @UseGuards(HubAuthGuard)
  async me(
    @CurrentUser() user: HubRequestUser,
    @HubToken() token: string,
  ) {
    const memberships = await this.hubService.getUserMemberships(
      user.hubUserId,
      token,
    );

    return {
      user: {
        id: user.id,
        hubUserId: user.hubUserId,
        email: user.email,
        name: user.name,
        companyId: user.companyId,
      },
      memberships,
      currentMembership: user.membership,
    };
  }

  @Post('switch-company')
  @SkipThrottle()
  @HttpCode(HttpStatus.OK)
  @UseGuards(HubAuthGuard)
  async switchCompany(
    @Body() body: { companyId: string },
    @CurrentUser() user: HubRequestUser,
    @HubToken() token: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { companyId } = body;

    if (!companyId) {
      throw new BadRequestException('Company ID is required');
    }

    const memberships = await this.hubService.getUserMemberships(
      user.hubUserId,
      token,
    );

    const membership = memberships.find((m) => m.companyId === companyId);

    if (!membership) {
      throw new BadRequestException('User is not a member of this company');
    }

    if (!membership.isActive) {
      throw new BadRequestException('Membership is not active');
    }

    res.cookie('company_id', companyId, {
      ...COOKIE_OPTIONS,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return {
      success: true,
      membership,
    };
  }

  @Get('entitlements')
  @SkipThrottle()
  @UseGuards(HubAuthGuard)
  async getEntitlements(
    @CurrentUser() user: HubRequestUser,
    @HubToken() token: string,
  ): Promise<EntitlementsResponse | { entitlements: [] }> {
    if (!user.companyId) {
      return { entitlements: [] };
    }

    const entitlements = await this.hubService.getEntitlements(
      user.companyId,
      token,
    );

    return entitlements || { entitlements: [] };
  }
}
