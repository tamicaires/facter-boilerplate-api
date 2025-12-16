import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { AbilityService } from '../../auth/services/ability.service';
import { ForbiddenException } from '../../../core/exceptions';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';
import { CompanyContext } from '../../../application/company/services/company.service';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;
  let reflector: { getAllAndOverride: jest.Mock };
  let abilityService: { getAbilityForMembership: jest.Mock };

  const mockCompanyContext: CompanyContext = {
    companyId: 'company-123',
    companyName: 'Test Company',
    companySlug: 'test-company',
    membershipId: 'membership-123',
    roleId: 'role-123',
    roleName: 'Admin',
    isOwner: false,
  };

  const createMockContext = (company?: CompanyContext): ExecutionContext => {
    const request = { company };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  };

  beforeEach(async () => {
    reflector = { getAllAndOverride: jest.fn() };
    abilityService = { getAbilityForMembership: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermissionsGuard,
        { provide: Reflector, useValue: reflector },
        { provide: AbilityService, useValue: abilityService },
      ],
    }).compile();

    guard = module.get<PermissionsGuard>(PermissionsGuard);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('canActivate', () => {
    it('should return true when no permission is required', async () => {
      reflector.getAllAndOverride.mockReturnValue(null);
      const context = createMockContext(mockCompanyContext);

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(abilityService.getAbilityForMembership).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when company context is missing', async () => {
      reflector.getAllAndOverride.mockReturnValue({
        action: 'read',
        subject: 'User',
      });
      const context = createMockContext(undefined);

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should return true when user has required permission', async () => {
      reflector.getAllAndOverride.mockReturnValue({
        action: 'read',
        subject: 'User',
      });
      abilityService.getAbilityForMembership.mockResolvedValue({
        can: jest.fn().mockReturnValue(true),
      });
      const context = createMockContext(mockCompanyContext);

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('should throw ForbiddenException when user lacks permission', async () => {
      reflector.getAllAndOverride.mockReturnValue({
        action: 'delete',
        subject: 'User',
      });
      abilityService.getAbilityForMembership.mockResolvedValue({
        can: jest.fn().mockReturnValue(false),
      });
      const context = createMockContext(mockCompanyContext);

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should call getAbilityForMembership with correct membershipId', async () => {
      reflector.getAllAndOverride.mockReturnValue({
        action: 'read',
        subject: 'User',
      });
      abilityService.getAbilityForMembership.mockResolvedValue({
        can: jest.fn().mockReturnValue(true),
      });
      const context = createMockContext(mockCompanyContext);

      await guard.canActivate(context);

      expect(abilityService.getAbilityForMembership).toHaveBeenCalledWith(
        'membership-123',
      );
    });

    it('should check PERMISSION_KEY metadata', async () => {
      reflector.getAllAndOverride.mockReturnValue(null);
      const context = createMockContext(mockCompanyContext);

      await guard.canActivate(context);

      expect(reflector.getAllAndOverride).toHaveBeenCalledWith(PERMISSION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
    });
  });
});
