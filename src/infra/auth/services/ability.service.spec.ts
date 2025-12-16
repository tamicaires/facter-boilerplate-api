import { Test, TestingModule } from '@nestjs/testing';
import { AbilityService } from './ability.service';
import { AbilityFactory } from '../casl/ability.factory';
import { PrismaService } from '../../database/prisma/prisma.service';
import { CACHE_SERVICE } from '../../cache/cache.interface';

describe('AbilityService', () => {
  let service: AbilityService;
  let prismaService: { membership: { findUnique: jest.Mock } };
  let cacheService: {
    get: jest.Mock;
    set: jest.Mock;
    del: jest.Mock;
    keys: jest.Mock;
  };

  const mockMembershipWithPermissions = {
    id: 'membership-123',
    isOwner: false,
    role: {
      permissions: [
        { permission: { action: 'read', subject: 'User' } },
        { permission: { action: 'create', subject: 'User' } },
      ],
    },
  };

  const mockOwnerMembership = {
    id: 'owner-membership',
    isOwner: true,
    role: { permissions: [] },
  };

  beforeEach(async () => {
    prismaService = {
      membership: { findUnique: jest.fn() },
    };

    cacheService = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      keys: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AbilityService,
        AbilityFactory,
        { provide: PrismaService, useValue: prismaService },
        { provide: CACHE_SERVICE, useValue: cacheService },
      ],
    }).compile();

    service = module.get<AbilityService>(AbilityService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAbilityForMembership', () => {
    it('should return ability with permissions from database', async () => {
      cacheService.get.mockResolvedValue(null);
      prismaService.membership.findUnique.mockResolvedValue(
        mockMembershipWithPermissions,
      );

      const ability = await service.getAbilityForMembership('membership-123');

      expect(ability.can('read', 'User')).toBe(true);
      expect(ability.can('create', 'User')).toBe(true);
      expect(ability.can('delete', 'User')).toBe(false);
    });

    it('should return owner ability when isOwner is true', async () => {
      cacheService.get.mockResolvedValue(null);
      prismaService.membership.findUnique.mockResolvedValue(
        mockOwnerMembership,
      );

      const ability = await service.getAbilityForMembership('owner-membership');

      expect(ability.can('manage', 'all')).toBe(true);
      expect(ability.can('delete', 'User')).toBe(true);
    });

    it('should return empty ability when membership not found', async () => {
      cacheService.get.mockResolvedValue(null);
      prismaService.membership.findUnique.mockResolvedValue(null);

      const ability = await service.getAbilityForMembership('nonexistent');

      expect(ability.can('read', 'User')).toBe(false);
    });

    it('should use cached permissions and not hit database', async () => {
      cacheService.get.mockResolvedValue({
        permissions: [
          { action: 'read', subject: 'User' },
          { action: 'create', subject: 'User' },
        ],
      });

      const ability = await service.getAbilityForMembership('membership-123');

      expect(ability.can('read', 'User')).toBe(true);
      expect(prismaService.membership.findUnique).not.toHaveBeenCalled();
    });

    it('should cache permissions after fetching from database', async () => {
      cacheService.get.mockResolvedValue(null);
      prismaService.membership.findUnique.mockResolvedValue(
        mockMembershipWithPermissions,
      );

      await service.getAbilityForMembership('membership-123');

      expect(cacheService.set).toHaveBeenCalledWith(
        'ability:membership-123',
        {
          permissions: [
            { action: 'read', subject: 'User' },
            { action: 'create', subject: 'User' },
          ],
        },
        300,
      );
    });
  });

  describe('getPermissionsForMembership', () => {
    it('should return permissions array from cache', async () => {
      cacheService.get.mockResolvedValue({
        permissions: [
          { action: 'read', subject: 'User' },
          { action: 'create', subject: 'User' },
        ],
      });

      const permissions =
        await service.getPermissionsForMembership('membership-123');

      expect(permissions).toHaveLength(2);
      expect(permissions[0]).toEqual({
        action: 'read',
        subject: 'User',
      });
    });

    it('should fetch and cache permissions if not in cache', async () => {
      // Flow: getPermissionsForMembership -> getAbilityForMembership -> getPermissionsForMembership final read
      // 1st get: null (getPermissionsForMembership initial check)
      // 2nd get: null (getAbilityForMembership check)
      // 3rd get: cached value (getPermissionsForMembership final read after caching)
      cacheService.get
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          permissions: [{ action: 'read', subject: 'User' }],
        });
      prismaService.membership.findUnique.mockResolvedValue(
        mockMembershipWithPermissions,
      );

      const permissions =
        await service.getPermissionsForMembership('membership-123');

      expect(permissions).toHaveLength(1);
    });
  });

  describe('invalidateCache', () => {
    it('should delete cache entry', async () => {
      await service.invalidateCache('membership-123');

      expect(cacheService.del).toHaveBeenCalledWith('ability:membership-123');
    });
  });

  describe('invalidateAllCache', () => {
    it('should delete all ability cache entries', async () => {
      cacheService.keys.mockResolvedValue([
        'ability:membership-1',
        'ability:membership-2',
      ]);

      await service.invalidateAllCache();

      expect(cacheService.keys).toHaveBeenCalledWith('ability:*');
      expect(cacheService.del).toHaveBeenCalledTimes(2);
      expect(cacheService.del).toHaveBeenCalledWith('ability:membership-1');
      expect(cacheService.del).toHaveBeenCalledWith('ability:membership-2');
    });
  });
});
