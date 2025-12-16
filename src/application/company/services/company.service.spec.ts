import { Test, TestingModule } from '@nestjs/testing';
import { CompanyService } from './company.service';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';

describe('CompanyService', () => {
  let service: CompanyService;
  let prismaService: {
    membership: { findFirst: jest.Mock };
    company: { findUnique: jest.Mock };
  };

  const mockMembership = {
    id: 'membership-123',
    userId: 'user-123',
    companyId: 'company-123',
    roleId: 'role-123',
    isOwner: true,
    isActive: true,
    company: {
      id: 'company-123',
      name: 'Test Company',
      slug: 'test-company',
    },
    role: {
      id: 'role-123',
      name: 'Admin',
    },
  };

  beforeEach(async () => {
    prismaService = {
      membership: { findFirst: jest.fn() },
      company: { findUnique: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompanyService,
        { provide: PrismaService, useValue: prismaService },
      ],
    }).compile();

    service = module.get<CompanyService>(CompanyService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getMembershipContext', () => {
    it('should return company context when membership exists', async () => {
      prismaService.membership.findFirst.mockResolvedValue(mockMembership);

      const result = await service.getMembershipContext(
        'user-123',
        'company-123',
      );

      expect(result).toEqual({
        companyId: 'company-123',
        companyName: 'Test Company',
        companySlug: 'test-company',
        membershipId: 'membership-123',
        roleId: 'role-123',
        roleName: 'Admin',
        isOwner: true,
      });
      expect(prismaService.membership.findFirst).toHaveBeenCalledWith({
        where: {
          userId: 'user-123',
          companyId: 'company-123',
          isActive: true,
        },
        include: {
          company: true,
          role: true,
        },
      });
    });

    it('should return null when membership does not exist', async () => {
      prismaService.membership.findFirst.mockResolvedValue(null);

      const result = await service.getMembershipContext(
        'user-123',
        'company-456',
      );

      expect(result).toBeNull();
    });
  });

  describe('userHasAccessToCompany', () => {
    it('should return true when user has active membership', async () => {
      prismaService.membership.findFirst.mockResolvedValue(mockMembership);

      const result = await service.userHasAccessToCompany(
        'user-123',
        'company-123',
      );

      expect(result).toBe(true);
    });

    it('should return false when user has no membership', async () => {
      prismaService.membership.findFirst.mockResolvedValue(null);

      const result = await service.userHasAccessToCompany(
        'user-123',
        'company-456',
      );

      expect(result).toBe(false);
    });
  });

  describe('getCompanyById', () => {
    it('should return company when found', async () => {
      const mockCompany = { id: 'company-123', name: 'Test', slug: 'test' };
      prismaService.company.findUnique.mockResolvedValue(mockCompany);

      const result = await service.getCompanyById('company-123');

      expect(result).toEqual(mockCompany);
      expect(prismaService.company.findUnique).toHaveBeenCalledWith({
        where: { id: 'company-123' },
      });
    });

    it('should return null when company not found', async () => {
      prismaService.company.findUnique.mockResolvedValue(null);

      const result = await service.getCompanyById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('getCompanyBySlug', () => {
    it('should return company when found', async () => {
      const mockCompany = { id: 'company-123', name: 'Test', slug: 'test' };
      prismaService.company.findUnique.mockResolvedValue(mockCompany);

      const result = await service.getCompanyBySlug('test');

      expect(result).toEqual(mockCompany);
      expect(prismaService.company.findUnique).toHaveBeenCalledWith({
        where: { slug: 'test' },
      });
    });

    it('should return null when company not found', async () => {
      prismaService.company.findUnique.mockResolvedValue(null);

      const result = await service.getCompanyBySlug('nonexistent');

      expect(result).toBeNull();
    });
  });
});
