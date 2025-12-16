import { Injectable } from '@nestjs/common';
import { AbilityService } from '../../../infra/auth/services/ability.service';
import { CompanyContext } from '../../company/services/company.service';
import { RawPermission } from '../../../infra/auth/casl/casl.types';

export interface PermissionsResponseDto {
  role: string;
  isOwner: boolean;
  permissions: RawPermission[];
}

@Injectable()
export class GetPermissionsUseCase {
  constructor(private readonly abilityService: AbilityService) {}

  async execute(company: CompanyContext): Promise<PermissionsResponseDto> {
    const permissions = await this.abilityService.getPermissionsForMembership(
      company.membershipId,
    );

    return {
      role: company.roleName,
      isOwner: company.isOwner,
      permissions,
    };
  }
}
