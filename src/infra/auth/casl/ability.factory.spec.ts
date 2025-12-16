import { AbilityFactory } from './ability.factory';
import { RawPermission } from './casl.types';

describe('AbilityFactory', () => {
  let factory: AbilityFactory;

  beforeEach(() => {
    factory = new AbilityFactory();
  });

  it('should be defined', () => {
    expect(factory).toBeDefined();
  });

  describe('createForPermissions', () => {
    it('should create ability with given permissions', () => {
      const permissions: RawPermission[] = [
        { action: 'read', subject: 'User' },
        { action: 'create', subject: 'User' },
      ];

      const ability = factory.createForPermissions(permissions);

      expect(ability.can('read', 'User')).toBe(true);
      expect(ability.can('create', 'User')).toBe(true);
      expect(ability.can('delete', 'User')).toBe(false);
    });

    it('should handle multiple permissions for different subjects', () => {
      const permissions: RawPermission[] = [
        { action: 'read', subject: 'User' },
        { action: 'read', subject: 'Company' },
        { action: 'update', subject: 'Company' },
      ];

      const ability = factory.createForPermissions(permissions);

      expect(ability.can('read', 'User')).toBe(true);
      expect(ability.can('read', 'Company')).toBe(true);
      expect(ability.can('update', 'Company')).toBe(true);
      expect(ability.can('delete', 'Company')).toBe(false);
    });

    it('should return empty ability for empty permissions', () => {
      const ability = factory.createForPermissions([]);

      expect(ability.can('read', 'User')).toBe(false);
      expect(ability.can('manage', 'all')).toBe(false);
    });
  });

  describe('createForOwner', () => {
    it('should create ability with manage all permissions', () => {
      const ability = factory.createForOwner();

      expect(ability.can('manage', 'all')).toBe(true);
      expect(ability.can('read', 'User')).toBe(true);
      expect(ability.can('delete', 'Company')).toBe(true);
      expect(ability.can('create', 'Role')).toBe(true);
    });
  });

  describe('createEmpty', () => {
    it('should create ability with no permissions', () => {
      const ability = factory.createEmpty();

      expect(ability.can('read', 'User')).toBe(false);
      expect(ability.can('manage', 'all')).toBe(false);
    });
  });
});
