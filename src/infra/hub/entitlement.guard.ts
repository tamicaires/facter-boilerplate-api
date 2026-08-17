import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { HubService } from './hub.service';
import { HubRequestUser } from './types/hub.types';

export const ENTITLEMENT_KEY = 'entitlement';

interface AuthenticatedRequest {
  user?: HubRequestUser;
  hubToken?: string;
}

@Injectable()
export class EntitlementGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly hubService: HubService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredFeature = this.reflector.get<string>(
      ENTITLEMENT_KEY,
      context.getHandler(),
    );

    // No entitlement required
    if (!requiredFeature) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    const token = request.hubToken;

    if (!user || !token) {
      throw new ForbiddenException('Authentication required');
    }

    if (!user.companyId) {
      throw new ForbiddenException('Company context required');
    }

    // Check entitlement with Hub
    const hasAccess = await this.hubService.checkFeature(
      user.companyId,
      requiredFeature,
      token,
    );

    if (!hasAccess) {
      throw new ForbiddenException(
        `Access denied: '${requiredFeature}' feature not available for your plan`,
      );
    }

    return true;
  }
}
