import { z } from 'zod';

// Hub User from token introspection
export const hubUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  avatar: z.string().url().nullable().optional(),
  emailVerified: z.boolean(),
  createdAt: z.string().datetime().optional(),
});

export type HubUser = z.infer<typeof hubUserSchema>;

// Hub Company/Membership
export const hubMembershipSchema = z.object({
  id: z.string(),
  companyId: z.string(),
  companyName: z.string(),
  companySlug: z.string(),
  role: z.string(),
  isOwner: z.boolean(),
  isActive: z.boolean(),
});

export type HubMembership = z.infer<typeof hubMembershipSchema>;

// Token introspection response
export const tokenIntrospectionSchema = z.object({
  active: z.boolean(),
  sub: z.string().optional(),
  email: z.string().email().optional(),
  name: z.string().optional(),
  exp: z.number().optional(),
  iat: z.number().optional(),
  scope: z.string().optional(),
  clientId: z.string().optional(),
  productId: z.string().optional(),
  companyId: z.string().optional(),
});

export type TokenIntrospection = z.infer<typeof tokenIntrospectionSchema>;

// Entitlements
export const entitlementSchema = z.object({
  id: z.string(),
  featureKey: z.string(),
  name: z.string(),
  enabled: z.boolean(),
  limit: z.number().nullable().optional(),
  usage: z.number().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export type Entitlement = z.infer<typeof entitlementSchema>;

export const entitlementsResponseSchema = z.object({
  entitlements: z.array(entitlementSchema),
  productId: z.string(),
  companyId: z.string(),
  planId: z.string().optional(),
  planName: z.string().optional(),
});

export type EntitlementsResponse = z.infer<typeof entitlementsResponseSchema>;

// OAuth token exchange
export const tokenExchangeResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  tokenType: z.string(),
  expiresIn: z.number(),
  scope: z.string().optional(),
});

export type TokenExchangeResponse = z.infer<typeof tokenExchangeResponseSchema>;

// Webhook events
export const webhookEventSchema = z.object({
  id: z.string(),
  type: z.enum([
    'user.created',
    'user.updated',
    'user.deleted',
    'membership.created',
    'membership.updated',
    'membership.deleted',
    'subscription.created',
    'subscription.updated',
    'subscription.cancelled',
    'entitlement.updated',
  ]),
  timestamp: z.string().datetime(),
  data: z.record(z.string(), z.unknown()),
});

export type WebhookEvent = z.infer<typeof webhookEventSchema>;

// Request user (attached to request after auth)
export interface HubRequestUser {
  id: string;
  hubUserId: string;
  email: string;
  name: string;
  companyId: string;
  membership: HubMembership | null;
}
