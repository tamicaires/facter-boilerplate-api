import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import {
  TokenIntrospection,
  tokenIntrospectionSchema,
  EntitlementsResponse,
  entitlementsResponseSchema,
  TokenExchangeResponse,
  tokenExchangeResponseSchema,
  HubMembership,
  hubMembershipSchema,
} from './types/hub.types';

interface HubConfig {
  apiUrl: string;
  clientId: string;
  clientSecret: string;
  webhookSecret: string;
  productId: string;
}

@Injectable()
export class HubService implements OnModuleInit {
  private readonly logger = new Logger(HubService.name);
  private config: HubConfig;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    this.config = {
      apiUrl: this.configService.getOrThrow<string>('hub.apiUrl'),
      clientId: this.configService.getOrThrow<string>('hub.clientId'),
      clientSecret: this.configService.getOrThrow<string>('hub.clientSecret'),
      webhookSecret: this.configService.getOrThrow<string>('hub.webhookSecret'),
      productId: this.configService.getOrThrow<string>('hub.productId'),
    };
  }

  /**
   * Validate an access token with the Hub
   * Returns token information if valid, null if invalid
   */
  async introspectToken(token: string): Promise<TokenIntrospection | null> {
    try {
      const response = await fetch(`${this.config.apiUrl}/oauth/introspect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: this.getBasicAuth(),
        },
        body: new URLSearchParams({
          token,
          token_type_hint: 'access_token',
        }),
      });

      if (!response.ok) {
        this.logger.warn(`Token introspection failed: ${response.status}`);
        return null;
      }

      const data = await response.json();
      const parsed = tokenIntrospectionSchema.safeParse(data);

      if (!parsed.success) {
        this.logger.error('Invalid introspection response', parsed.error);
        return null;
      }

      return parsed.data.active ? parsed.data : null;
    } catch (error) {
      this.logger.error('Token introspection error', error);
      return null;
    }
  }

  /**
   * Exchange authorization code for tokens
   */
  async exchangeCode(
    code: string,
    redirectUri: string,
  ): Promise<TokenExchangeResponse | null> {
    try {
      const response = await fetch(`${this.config.apiUrl}/oauth/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: this.getBasicAuth(),
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        this.logger.warn(`Code exchange failed: ${response.status} - ${error}`);
        return null;
      }

      const data = await response.json();
      const parsed = tokenExchangeResponseSchema.safeParse({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        tokenType: data.token_type,
        expiresIn: data.expires_in,
        scope: data.scope,
      });

      if (!parsed.success) {
        this.logger.error('Invalid token response', parsed.error);
        return null;
      }

      return parsed.data;
    } catch (error) {
      this.logger.error('Code exchange error', error);
      return null;
    }
  }

  /**
   * Refresh tokens using refresh token
   */
  async refreshTokens(refreshToken: string): Promise<TokenExchangeResponse | null> {
    try {
      const response = await fetch(`${this.config.apiUrl}/oauth/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: this.getBasicAuth(),
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
        }),
      });

      if (!response.ok) {
        this.logger.warn(`Token refresh failed: ${response.status}`);
        return null;
      }

      const data = await response.json();
      const parsed = tokenExchangeResponseSchema.safeParse({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        tokenType: data.token_type,
        expiresIn: data.expires_in,
        scope: data.scope,
      });

      if (!parsed.success) {
        this.logger.error('Invalid refresh response', parsed.error);
        return null;
      }

      return parsed.data;
    } catch (error) {
      this.logger.error('Token refresh error', error);
      return null;
    }
  }

  /**
   * Get user memberships for this product
   */
  async getUserMemberships(
    userId: string,
    accessToken: string,
  ): Promise<HubMembership[]> {
    try {
      const response = await fetch(
        `${this.config.apiUrl}/users/${userId}/memberships?productId=${this.config.productId}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (!response.ok) {
        this.logger.warn(`Get memberships failed: ${response.status}`);
        return [];
      }

      const data = await response.json();
      const memberships: HubMembership[] = [];

      for (const item of data.memberships || []) {
        const parsed = hubMembershipSchema.safeParse(item);
        if (parsed.success) {
          memberships.push(parsed.data);
        }
      }

      return memberships;
    } catch (error) {
      this.logger.error('Get memberships error', error);
      return [];
    }
  }

  /**
   * Get entitlements for a company
   */
  async getEntitlements(
    companyId: string,
    accessToken: string,
  ): Promise<EntitlementsResponse | null> {
    try {
      const response = await fetch(
        `${this.config.apiUrl}/entitlements?companyId=${companyId}&productId=${this.config.productId}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (!response.ok) {
        this.logger.warn(`Get entitlements failed: ${response.status}`);
        return null;
      }

      const data = await response.json();
      const parsed = entitlementsResponseSchema.safeParse(data);

      if (!parsed.success) {
        this.logger.error('Invalid entitlements response', parsed.error);
        return null;
      }

      return parsed.data;
    } catch (error) {
      this.logger.error('Get entitlements error', error);
      return null;
    }
  }

  /**
   * Check if a feature is enabled for a company
   */
  async checkFeature(
    companyId: string,
    featureKey: string,
    accessToken: string,
  ): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.config.apiUrl}/entitlements/check?companyId=${companyId}&productId=${this.config.productId}&feature=${featureKey}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      return data.allowed === true;
    } catch (error) {
      this.logger.error('Check feature error', error);
      return false;
    }
  }

  /**
   * Validate webhook signature
   */
  validateWebhookSignature(payload: string, signature: string): boolean {
    const expectedSignature = createHmac('sha256', this.config.webhookSecret)
      .update(payload)
      .digest('hex');

    return `sha256=${expectedSignature}` === signature;
  }

  /**
   * Get OAuth authorization URL for SSO login
   */
  getAuthorizationUrl(redirectUri: string, state?: string): string {
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid profile email',
    });

    if (state) {
      params.set('state', state);
    }

    return `${this.config.apiUrl}/oauth/authorize?${params.toString()}`;
  }

  /**
   * Get OAuth logout URL - invalidates SSO session in Hub
   */
  getLogoutUrl(redirectUri: string): string {
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      post_logout_redirect_uri: redirectUri,
    });

    return `${this.config.apiUrl}/oauth/logout?${params.toString()}`;
  }

  private getBasicAuth(): string {
    const credentials = Buffer.from(
      `${this.config.clientId}:${this.config.clientSecret}`,
    ).toString('base64');
    return `Basic ${credentials}`;
  }
}
