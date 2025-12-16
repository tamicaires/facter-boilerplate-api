import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CompanyGuard, COMPANY_OPTIONAL_KEY } from './company.guard';
import {
  CompanyService,
  CompanyContext,
} from '../../../application/company/services/company.service';
import {
  ForbiddenException,
  BadRequestException,
} from '../../../core/exceptions';

interface MockRequest {
  user?: { id: string; email: string };
  headers: Record<string, string>;
  company?: CompanyContext;
}

describe('CompanyGuard', () => {
  let guard: CompanyGuard;
  let companyService: { getMembershipContext: jest.Mock };
  let reflector: { getAllAndOverride: jest.Mock };

  const mockCompanyContext = {
    companyId: 'company-123',
    companyName: 'Test Company',
    companySlug: 'test-company',
    membershipId: 'membership-123',
    roleId: 'role-123',
    roleName: 'Admin',
    isOwner: true,
  };

  const createMockContext = (
    user?: { id: string; email: string },
    companyId?: string,
  ): { context: ExecutionContext; request: MockRequest } => {
    const request: MockRequest = {
      user,
      headers: companyId ? { 'x-company-id': companyId } : {},
    };

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;

    return { context, request };
  };

  beforeEach(async () => {
    companyService = { getMembershipContext: jest.fn() };
    reflector = { getAllAndOverride: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompanyGuard,
        { provide: CompanyService, useValue: companyService },
        { provide: Reflector, useValue: reflector },
      ],
    }).compile();

    guard = module.get<CompanyGuard>(CompanyGuard);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('canActivate', () => {
    it('should throw ForbiddenException when user is not authenticated', async () => {
      const { context } = createMockContext(undefined, 'company-123');

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw BadRequestException when X-Company-ID header is missing', async () => {
      const { context } = createMockContext({
        id: 'user-123',
        email: 'test@test.com',
      });
      reflector.getAllAndOverride.mockReturnValue(false);

      await expect(guard.canActivate(context)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should return true when company is optional and header is missing', async () => {
      const { context } = createMockContext({
        id: 'user-123',
        email: 'test@test.com',
      });
      reflector.getAllAndOverride.mockReturnValue(true);

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('should throw BadRequestException when X-Company-ID is not a valid UUID', async () => {
      const { context } = createMockContext(
        { id: 'user-123', email: 'test@test.com' },
        'invalid-uuid',
      );
      reflector.getAllAndOverride.mockReturnValue(false);

      await expect(guard.canActivate(context)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw ForbiddenException when user has no access to company', async () => {
      const validUuid = '550e8400-e29b-41d4-a716-446655440000';
      const { context } = createMockContext(
        { id: 'user-123', email: 'test@test.com' },
        validUuid,
      );
      reflector.getAllAndOverride.mockReturnValue(false);
      companyService.getMembershipContext.mockResolvedValue(null);

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should attach company context to request when user has access', async () => {
      const validUuid = '550e8400-e29b-41d4-a716-446655440000';
      const { context, request } = createMockContext(
        { id: 'user-123', email: 'test@test.com' },
        validUuid,
      );
      reflector.getAllAndOverride.mockReturnValue(false);
      companyService.getMembershipContext.mockResolvedValue(mockCompanyContext);

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(request.company).toEqual(mockCompanyContext);
    });

    it('should check COMPANY_OPTIONAL_KEY metadata', async () => {
      const { context } = createMockContext({
        id: 'user-123',
        email: 'test@test.com',
      });
      reflector.getAllAndOverride.mockReturnValue(true);

      await guard.canActivate(context);

      expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
        COMPANY_OPTIONAL_KEY,
        [context.getHandler(), context.getClass()],
      );
    });

    it('should call getMembershipContext with correct parameters', async () => {
      const validUuid = '550e8400-e29b-41d4-a716-446655440000';
      const { context } = createMockContext(
        { id: 'user-123', email: 'test@test.com' },
        validUuid,
      );
      reflector.getAllAndOverride.mockReturnValue(false);
      companyService.getMembershipContext.mockResolvedValue(mockCompanyContext);

      await guard.canActivate(context);

      expect(companyService.getMembershipContext).toHaveBeenCalledWith(
        'user-123',
        validUuid,
      );
    });
  });
});
