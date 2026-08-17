import {
  Controller,
  Post,
  Body,
  Headers,
  RawBodyRequest,
  Req,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import { HubService } from './hub.service';
import { PrismaService } from '../database/prisma/prisma.service';
import { WebhookEvent, webhookEventSchema } from './types/hub.types';

@Controller('webhooks/hub')
export class HubWebhookController {
  private readonly logger = new Logger(HubWebhookController.name);

  constructor(
    private readonly hubService: HubService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-hub-signature') signature: string,
    @Body() body: unknown,
  ) {
    const rawBody = req.rawBody?.toString() || JSON.stringify(body);

    if (!signature || !this.hubService.validateWebhookSignature(rawBody, signature)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const parsed = webhookEventSchema.safeParse(body);
    if (!parsed.success) {
      this.logger.warn('Invalid webhook payload', parsed.error);
      return { received: true, processed: false };
    }

    const event = parsed.data;
    this.logger.log(`Processing webhook: ${event.type}`);

    try {
      await this.processEvent(event);
      return { received: true, processed: true };
    } catch (error) {
      this.logger.error(`Failed to process webhook: ${event.type}`, error);
      return { received: true, processed: false };
    }
  }

  private async processEvent(event: WebhookEvent): Promise<void> {
    switch (event.type) {
      case 'user.created':
      case 'user.updated':
        await this.syncUser(event.data);
        break;

      case 'user.deleted':
        await this.deleteUser(event.data);
        break;

      case 'membership.created':
      case 'membership.updated':
        await this.syncCompanyFromMembership(event.data);
        break;

      case 'subscription.updated':
      case 'subscription.cancelled':
        this.logger.log(`Subscription event: ${event.type}`, event.data);
        break;

      default:
        this.logger.log(`Unhandled event type: ${event.type}`);
    }
  }

  private async syncUser(data: Record<string, unknown>): Promise<void> {
    const hubUserId = data.id as string;
    const email = data.email as string;
    const name = data.name as string;
    const avatar = data.avatar as string | null;

    if (!hubUserId || !email) {
      this.logger.warn('Invalid user data in webhook');
      return;
    }

    await this.prisma.user.upsert({
      where: { hubUserId },
      create: {
        hubUserId,
        email,
        name: name || email.split('@')[0],
        avatar,
        isActive: true,
      },
      update: {
        email,
        name,
        avatar,
      },
    });

    this.logger.log(`Synced user: ${email}`);
  }

  private async deleteUser(data: Record<string, unknown>): Promise<void> {
    const hubUserId = data.id as string;

    if (!hubUserId) return;

    await this.prisma.user.updateMany({
      where: { hubUserId },
      data: { isActive: false },
    });

    this.logger.log(`Deactivated user: ${hubUserId}`);
  }

  private async syncCompanyFromMembership(data: Record<string, unknown>): Promise<void> {
    const company = data.company as Record<string, unknown> | undefined;

    if (!company) return;

    const hubCompanyId = company.id as string;
    const name = company.name as string;
    const slug = company.slug as string;
    const logo = company.logo as string | null;

    if (!hubCompanyId || !name || !slug) {
      this.logger.warn('Invalid company data in webhook');
      return;
    }

    await this.prisma.company.upsert({
      where: { hubCompanyId },
      create: {
        hubCompanyId,
        name,
        slug,
        logo,
        isActive: true,
      },
      update: {
        name,
        slug,
        logo,
      },
    });

    this.logger.log(`Synced company: ${name}`);
  }
}
