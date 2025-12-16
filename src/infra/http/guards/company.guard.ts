import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { z } from 'zod';
import {
  CompanyService,
  CompanyContext,
} from '../../../application/company/services/company.service';
import {
  ForbiddenException,
  BadRequestException,
} from '../../../core/exceptions';

export const COMPANY_OPTIONAL_KEY = 'company:optional';

const uuidSchema = z.string().uuid();

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string };
  company?: CompanyContext;
}

@Injectable()
export class CompanyGuard implements CanActivate {
  constructor(
    private readonly companyService: CompanyService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    this.validateUserAuthenticated(request);

    const isOptional = this.checkIfCompanyOptional(context);
    const companyId = this.extractCompanyId(request);

    if (!companyId) {
      return this.handleMissingCompanyId(isOptional);
    }

    this.validateCompanyIdFormat(companyId);

    const companyContext = await this.fetchCompanyContext(
      request.user!.id,
      companyId,
    );

    request.company = companyContext;

    return true;
  }

  private validateUserAuthenticated(request: AuthenticatedRequest): void {
    if (!request.user) {
      throw new ForbiddenException('Usuário não autenticado');
    }
  }

  private checkIfCompanyOptional(context: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean>(COMPANY_OPTIONAL_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false
    );
  }

  private extractCompanyId(request: AuthenticatedRequest): string | undefined {
    return request.headers['x-company-id'] as string | undefined;
  }

  private handleMissingCompanyId(isOptional: boolean): boolean {
    if (isOptional) {
      return true;
    }
    throw new BadRequestException('Header X-Company-ID é obrigatório');
  }

  private validateCompanyIdFormat(companyId: string): void {
    const result = uuidSchema.safeParse(companyId);
    if (!result.success) {
      throw new BadRequestException('X-Company-ID inválido');
    }
  }

  private async fetchCompanyContext(
    userId: string,
    companyId: string,
  ): Promise<CompanyContext> {
    const companyContext = await this.companyService.getMembershipContext(
      userId,
      companyId,
    );

    if (!companyContext) {
      throw new ForbiddenException('Você não tem acesso a esta empresa');
    }

    return companyContext;
  }
}
