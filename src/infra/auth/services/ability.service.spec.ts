import { Test, TestingModule } from '@nestjs/testing';
import { AbilityService } from './ability.service';
import { AbilityFactory } from '../casl/ability.factory';
import { PrismaService } from '../../database/prisma/prisma.service';

describe('AbilityService', () => {
  let service: AbilityService;
  let prismaService: { membership: { findUnique: jest.Mock } };

  const mockMembershipWithPermissions = {
    id: 'membership-123',
    isOwner: false,
    role: {
      permissions: [
        { permission: { action: 'read', subject: 'User', conditions: null } },
        { permission: { action: 'create', subject: 'User', conditions: null } },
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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AbilityService,
        AbilityFactory,
        { provide: PrismaService, useValue: prismaService },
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
      prismaService.membership.findUnique.mockResolvedValue(
        mockMembershipWithPermissions,
      );

      const ability = await service.getAbilityForMembership('membership-123');

      expect(ability.can('read', 'User')).toBe(true);
      expect(ability.can('create', 'User')).toBe(true);
      expect(ability.can('delete', 'User')).toBe(false);
    });

    it('should return owner ability when isOwner is true', async () => {
      prismaService.membership.findUnique.mockResolvedValue(
        mockOwnerMembership,
      );

      const ability = await service.getAbilityForMembership('owner-membership');

      expect(ability.can('manage', 'all')).toBe(true);
      expect(ability.can('delete', 'User')).toBe(true);
    });

    it('should return empty ability when membership not found', async () => {
      prismaService.membership.findUnique.mockResolvedValue(null);

      const ability = await service.getAbilityForMembership('nonexistent');

      expect(ability.can('read', 'User')).toBe(false);
    });

    it('should cache ability and not hit database again', async () => {
      prismaService.membership.findUnique.mockResolvedValue(
        mockMembershipWithPermissions,
      );

      await service.getAbilityForMembership('membership-123');
      await service.getAbilityForMembership('membership-123');

      expect(prismaService.membership.findUnique).toHaveBeenCalledTimes(1);
    });
  });

  describe('getPermissionsForMembership', () => {
    it('should return permissions array', async () => {
      prismaService.membership.findUnique.mockResolvedValue(
        mockMembershipWithPermissions,
      );

      const permissions =
        await service.getPermissionsForMembership('membership-123');

      expect(permissions).toHaveLength(2);
      expect(permissions[0]).toEqual({
        action: 'read',
        subject: 'User',
      });
    });

    it('should return cached permissions', async () => {
      prismaService.membership.findUnique.mockResolvedValue(
        mockMembershipWithPermissions,
      );

      await service.getAbilityForMembership('membership-123');
      const permissions =
        await service.getPermissionsForMembership('membership-123');

      expect(prismaService.membership.findUnique).toHaveBeenCalledTimes(1);
      expect(permissions).toHaveLength(2);
    });
  });

  describe('invalidateCache', () => {
    it('should remove entry from cache', async () => {
      prismaService.membership.findUnique.mockResolvedValue(
        mockMembershipWithPermissions,
      );

      await service.getAbilityForMembership('membership-123');
      service.invalidateCache('membership-123');
      await service.getAbilityForMembership('membership-123');

      expect(prismaService.membership.findUnique).toHaveBeenCalledTimes(2);
    });
  });

  describe('invalidateAllCache', () => {
    it('should clear all cache entries', async () => {
      prismaService.membership.findUnique.mockResolvedValue(
        mockMembershipWithPermissions,
      );

      await service.getAbilityForMembership('membership-1');
      await service.getAbilityForMembership('membership-2');
      service.invalidateAllCache();
      await service.getAbilityForMembership('membership-1');
      await service.getAbilityForMembership('membership-2');

      expect(prismaService.membership.findUnique).toHaveBeenCalledTimes(4);
    });
  });
});
