import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';

export interface CompanyContext {
  companyId: string;
  companyName: string;
  companySlug: string;
  membershipId: string;
  roleId: string;
  roleName: string;
  isOwner: boolean;
}

@Injectable()
export class CompanyService {
  constructor(private readonly prisma: PrismaService) {}

  async getMembershipContext(
    userId: string,
    companyId: string,
  ): Promise<CompanyContext | null> {
    const membership = await this.prisma.membership.findFirst({
      where: {
        userId,
        companyId,
        isActive: true,
      },
      include: {
        company: true,
        role: true,
      },
    });

    if (!membership) {
      return null;
    }

    return {
      companyId: membership.companyId,
      companyName: membership.company.name,
      companySlug: membership.company.slug,
      membershipId: membership.id,
      roleId: membership.roleId,
      roleName: membership.role.name,
      isOwner: membership.isOwner,
    };
  }

  async userHasAccessToCompany(
    userId: string,
    companyId: string,
  ): Promise<boolean> {
    const membership = await this.prisma.membership.findFirst({
      where: {
        userId,
        companyId,
        isActive: true,
      },
    });

    return !!membership;
  }

  async getCompanyById(companyId: string) {
    return this.prisma.company.findUnique({
      where: { id: companyId },
    });
  }

  async getCompanyBySlug(slug: string) {
    return this.prisma.company.findUnique({
      where: { slug },
    });
  }
}
