import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HubService } from './hub.service';
import { HubAuthGuard } from './hub-auth.guard';
import { EntitlementGuard } from './entitlement.guard';
import { HubWebhookController } from './hub-webhook.controller';
import { hubConfig } from '../../config/hub.config';

@Global()
@Module({
  imports: [ConfigModule.forFeature(hubConfig)],
  controllers: [HubWebhookController],
  providers: [HubService, HubAuthGuard, EntitlementGuard],
  exports: [HubService, HubAuthGuard, EntitlementGuard],
})
export class HubModule {}
