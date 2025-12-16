import { Injectable, Inject } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AbilityFactory, AppAbility } from '../casl/ability.factory';
import { RawPermission } from '../casl/casl.types';
import { ICacheService, CACHE_SERVICE } from '../../cache/cache.interface';

interface CachedPermissions {
  permissions: RawPermission[];
}

@Injectable()
export class AbilityService {
  private readonly CACHE_PREFIX = 'ability';
  private readonly CACHE_TTL = 300; // 5 minutes in seconds

  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: AbilityFactory,
    @Inject(CACHE_SERVICE) private readonly cacheService: ICacheService,
  ) {}

  async getAbilityForMembership(membershipId: string): Promise<AppAbility> {
    const cached = await this.getFromCache(membershipId);
    if (cached) {
      return this.abilityFactory.createForPermissions(cached.permissions);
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
    const cached = await this.getFromCache(membershipId);
    if (cached) {
      return cached.permissions;
    }

    await this.getAbilityForMembership(membershipId);
    const newCached = await this.getFromCache(membershipId);
    return newCached?.permissions ?? [];
  }

  async invalidateCache(membershipId: string): Promise<void> {
    await this.cacheService.del(this.getCacheKey(membershipId));
  }

  async invalidateAllCache(): Promise<void> {
    const keys = await this.cacheService.keys(`${this.CACHE_PREFIX}:*`);
    for (const key of keys) {
      await this.cacheService.del(key);
    }
  }

  private getCacheKey(membershipId: string): string {
    return `${this.CACHE_PREFIX}:${membershipId}`;
  }

  private async getFromCache(
    membershipId: string,
  ): Promise<CachedPermissions | null> {
    return this.cacheService.get<CachedPermissions>(
      this.getCacheKey(membershipId),
    );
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

  private async cacheOwnerAbility(membershipId: string): Promise<AppAbility> {
    const permissions: RawPermission[] = [{ action: 'manage', subject: 'all' }];

    await this.cacheService.set(
      this.getCacheKey(membershipId),
      { permissions },
      this.CACHE_TTL,
    );

    return this.abilityFactory.createForOwner();
  }

  private async cacheRoleAbility(
    membershipId: string,
    membership: {
      role: {
        permissions: Array<{
          permission: { action: string; subject: string };
        }>;
      };
    },
  ): Promise<AppAbility> {
    const permissions: RawPermission[] = membership.role.permissions.map(
      (rp) => ({
        action: rp.permission.action,
        subject: rp.permission.subject,
      }),
    );

    await this.cacheService.set(
      this.getCacheKey(membershipId),
      { permissions },
      this.CACHE_TTL,
    );

    return this.abilityFactory.createForPermissions(permissions);
  }
}
