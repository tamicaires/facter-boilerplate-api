import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AbilityFactory, AppAbility } from '../casl/ability.factory';
import { RawPermission } from '../casl/casl.types';

interface CacheEntry {
  ability: AppAbility;
  permissions: RawPermission[];
  expiresAt: number;
}

@Injectable()
export class AbilityService {
  private cache = new Map<string, CacheEntry>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: AbilityFactory,
  ) {}

  async getAbilityForMembership(membershipId: string): Promise<AppAbility> {
    const cached = this.getFromCache(membershipId);
    if (cached) {
      return cached.ability;
    }

    const membership = await this.fetchMembershipWithPermissions(membershipId);

    if (!membership) {
      return this.abilityFactory.createEmpty();
    }

    if (membership.isOwner) {
      return this.cacheOwnerAbility(membershipId);
    }

    return this.cacheRoleAbility(membershipId, membership);
  }

  async getPermissionsForMembership(
    membershipId: string,
  ): Promise<RawPermission[]> {
    const cached = this.getFromCache(membershipId);
    if (cached) {
      return cached.permissions;
    }

    await this.getAbilityForMembership(membershipId);
    return this.cache.get(membershipId)?.permissions ?? [];
  }

  invalidateCache(membershipId: string): void {
    this.cache.delete(membershipId);
  }

  invalidateAllCache(): void {
    this.cache.clear();
  }

  private getFromCache(membershipId: string): CacheEntry | null {
    const cached = this.cache.get(membershipId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached;
    }
    return null;
  }

  private async fetchMembershipWithPermissions(membershipId: string) {
    return this.prisma.membership.findUnique({
      where: { id: membershipId },
      include: {
        role: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
      },
    });
  }

  private cacheOwnerAbility(membershipId: string): AppAbility {
    const ability = this.abilityFactory.createForOwner();
    const permissions: RawPermission[] = [{ action: 'manage', subject: 'all' }];

    this.cache.set(membershipId, {
      ability,
      permissions,
      expiresAt: Date.now() + this.CACHE_TTL,
    });

    return ability;
  }

  private cacheRoleAbility(
    membershipId: string,
    membership: {
      role: {
        permissions: Array<{
          permission: { action: string; subject: string };
        }>;
      };
    },
  ): AppAbility {
    const permissions: RawPermission[] = membership.role.permissions.map(
      (rp) => ({
        action: rp.permission.action,
        subject: rp.permission.subject,
      }),
    );

    const ability = this.abilityFactory.createForPermissions(permissions);

    this.cache.set(membershipId, {
      ability,
      permissions,
      expiresAt: Date.now() + this.CACHE_TTL,
    });

    return ability;
  }
}
