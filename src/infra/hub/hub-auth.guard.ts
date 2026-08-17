import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { HubService } from './hub.service';
import { HubRequestUser } from './types/hub.types';
import { PrismaService } from '../database/prisma/prisma.service';

interface AuthenticatedRequest extends Request {
  user?: HubRequestUser;
  hubToken?: string;
}

const COOKIE_NAME = 'hub_access_token';

@Injectable()
export class HubAuthGuard implements CanActivate {
  constructor(
    private readonly hubService: HubService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('Token not provided');
    }

    // Validate token with Hub
    const introspection = await this.hubService.introspectToken(token);

    if (!introspection || !introspection.active) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Get or create local user
    const user = await this.getOrCreateLocalUser(introspection.sub!, introspection.email!);

    // Get company context from header or token
    const companyId = this.extractCompanyId(request, introspection.companyId);

    // Get membership if company is specified
    let membership = null;
    if (companyId) {
      const memberships = await this.hubService.getUserMemberships(
        introspection.sub!,
        token,
      );
      membership = memberships.find((m) => m.companyId === companyId) || null;
    }

    // Attach user info to request
    request.user = {
      id: user.id,
      hubUserId: introspection.sub!,
      email: introspection.email!,
      name: introspection.name || user.name,
      companyId: companyId || '',
      membership,
    };

    // Store token for later use (e.g., calling Hub APIs)
    request.hubToken = token;

    return true;
  }

  private extractToken(request: AuthenticatedRequest): string | null {
    // Try cookie first
    const cookies = request.cookies as Record<string, string> | undefined;
    const cookieToken = cookies?.[COOKIE_NAME];
    if (cookieToken) return cookieToken;

    // Fallback to Authorization header
    const [type, headerToken] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? headerToken : null;
  }

  private extractCompanyId(
    request: AuthenticatedRequest,
    tokenCompanyId?: string,
  ): string | null {
    // Priority: X-Company-ID header > token companyId > cookie
    const headerCompanyId = request.headers['x-company-id'] as string;
    if (headerCompanyId) return headerCompanyId;

    if (tokenCompanyId) return tokenCompanyId;

    const cookies = request.cookies as Record<string, string> | undefined;
    return cookies?.['company_id'] || null;
  }

  private async getOrCreateLocalUser(
    hubUserId: string,
    email: string,
  ): Promise<{ id: string; name: string }> {
    // Try to find existing user by hubUserId
    let user = await this.prisma.user.findUnique({
      where: { hubUserId },
      select: { id: true, name: true },
    });

    if (!user) {
      // Try to find by email (migration case)
      user = await this.prisma.user.findUnique({
        where: { email },
        select: { id: true, name: true },
      });

      if (user) {
        // Link existing user to Hub
        await this.prisma.user.update({
          where: { id: user.id },
          data: { hubUserId },
        });
      }
    }

    if (!user) {
      // Create new local user
      user = await this.prisma.user.create({
        data: {
          hubUserId,
          email,
          name: email.split('@')[0], // Default name from email
          isActive: true,
        },
        select: { id: true, name: true },
      });
    }

    return user;
  }
}
