import { Module, Global } from '@nestjs/common';
import { AbilityFactory } from './ability.factory';
import { AbilityService } from '../services/ability.service';
import { PermissionsGuard } from '../../http/guards/permissions.guard';

@Global()
@Module({
  providers: [AbilityFactory, AbilityService, PermissionsGuard],
  exports: [AbilityFactory, AbilityService, PermissionsGuard],
})
export class CaslModule {}
