import { Test, TestingModule } from '@nestjs/testing';
import { GetPermissionsUseCase } from './get-permissions.use-case';
import { AbilityService } from '../../../infra/auth/services/ability.service';
import { CompanyContext } from '../../company/services/company.service';

describe('GetPermissionsUseCase', () => {
  let useCase: GetPermissionsUseCase;
  let abilityService: { getPermissionsForMembership: jest.Mock };

  const mockCompanyContext: CompanyContext = {
    companyId: 'company-123',
    companyName: 'Test Company',
    companySlug: 'test-company',
    membershipId: 'membership-123',
    roleId: 'role-123',
    roleName: 'admin',
    isOwner: false,
  };

  const mockOwnerContext: CompanyContext = {
    companyId: 'company-123',
    companyName: 'Test Company',
    companySlug: 'test-company',
    membershipId: 'membership-owner',
    roleId: 'role-owner',
    roleName: 'owner',
    isOwner: true,
  };

  const mockPermissions = [
    { action: 'read', subject: 'User' },
    { action: 'create', subject: 'User' },
    { action: 'update', subject: 'User' },
  ];

  const mockOwnerPermissions = [{ action: 'manage', subject: 'all' }];

  beforeEach(async () => {
    abilityService = {
      getPermissionsForMembership: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetPermissionsUseCase,
        { provide: AbilityService, useValue: abilityService },
      ],
    }).compile();

    useCase = module.get<GetPermissionsUseCase>(GetPermissionsUseCase);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should return permissions for regular user', async () => {
      abilityService.getPermissionsForMembership.mockResolvedValue(
        mockPermissions,
      );

      const result = await useCase.execute(mockCompanyContext);

      expect(result.role).toBe('admin');
      expect(result.isOwner).toBe(false);
      expect(result.permissions).toEqual(mockPermissions);
      expect(abilityService.getPermissionsForMembership).toHaveBeenCalledWith(
        'membership-123',
      );
    });

    it('should return manage all for owner', async () => {
      abilityService.getPermissionsForMembership.mockResolvedValue(
        mockOwnerPermissions,
      );

      const result = await useCase.execute(mockOwnerContext);

      expect(result.role).toBe('owner');
      expect(result.isOwner).toBe(true);
      expect(result.permissions).toEqual(mockOwnerPermissions);
    });

    it('should return empty permissions when user has none', async () => {
      abilityService.getPermissionsForMembership.mockResolvedValue([]);

      const result = await useCase.execute(mockCompanyContext);

      expect(result.permissions).toEqual([]);
    });

    it('should use membershipId from company context', async () => {
      abilityService.getPermissionsForMembership.mockResolvedValue([]);

      await useCase.execute(mockCompanyContext);

      expect(abilityService.getPermissionsForMembership).toHaveBeenCalledWith(
        mockCompanyContext.membershipId,
      );
    });
  });
});
