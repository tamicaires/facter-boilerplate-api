import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { HubRequestUser } from '../types/hub.types';

/**
 * Extract current user from request
 * Use after HubAuthGuard
 *
 * @example
 * @UseGuards(HubAuthGuard)
 * async getProfile(@CurrentUser() user: HubRequestUser) { ... }
 *
 * @example
 * @UseGuards(HubAuthGuard)
 * async getProfile(@CurrentUser('id') userId: string) { ... }
 */
export const CurrentUser = createParamDecorator(
  (data: keyof HubRequestUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as HubRequestUser;

    if (!user) {
      return null;
    }

    return data ? user[data] : user;
  },
);

/**
 * Extract Hub access token from request
 * Useful for making authenticated calls to Hub API
 */
export const HubToken = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.hubToken as string | undefined;
  },
);
