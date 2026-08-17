import { SetMetadata } from '@nestjs/common';
import { ENTITLEMENT_KEY } from '../entitlement.guard';

/**
 * Decorator to require a specific feature entitlement
 *
 * @example
 * @UseGuards(HubAuthGuard, EntitlementGuard)
 * @RequireEntitlement('reports')
 * async getReports() { ... }
 */
export const RequireEntitlement = (featureKey: string) =>
  SetMetadata(ENTITLEMENT_KEY, featureKey);
