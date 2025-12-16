import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AbilityService } from '../../auth/services/ability.service';
import {
  PERMISSION_KEY,
  RequiredPermission,
} from '../decorators/require-permission.decorator';
import { CompanyContext } from '../../../application/company/services/company.service';
import { ForbiddenException } from '../../../core/exceptions';

interface RequestWithCompany extends Request {
  company?: CompanyContext;
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly abilityService: AbilityService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this.getRequiredPermission(context);

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithCompany>();
    const company = request.company;

    this.validateCompanyContext(company);

    const ability = await this.abilityService.getAbilityForMembership(
      company.membershipId,
    );

    this.validatePermission(ability, requiredPermission);

    return true;
  }

  private getRequiredPermission(
    context: ExecutionContext,
  ): RequiredPermission | null {
    return (
      this.reflector.getAllAndOverride<RequiredPermission>(PERMISSION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? null
    );
  }

  private validateCompanyContext(
    company: CompanyContext | undefined,
  ): asserts company is CompanyContext {
    if (!company) {
      throw new ForbiddenException('Contexto de empresa não encontrado');
    }
  }

  private validatePermission(
    ability: { can: (action: string, subject: string) => boolean },
    permission: RequiredPermission,
  ): void {
    const canDo = ability.can(permission.action, permission.subject);

    if (!canDo) {
      throw new ForbiddenException(
        `Sem permissão para ${permission.action} em ${permission.subject}`,
      );
    }
  }
}
