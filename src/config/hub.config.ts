import { registerAs } from '@nestjs/config';
import { getEnv } from './env.config';

export const hubConfig = registerAs('hub', () => {
  const env = getEnv();

  return {
    apiUrl: env.HUB_API_URL,
    clientId: env.HUB_CLIENT_ID,
    clientSecret: env.HUB_CLIENT_SECRET,
    webhookSecret: env.HUB_WEBHOOK_SECRET,
    productId: env.HUB_PRODUCT_ID,
  };
});

export type HubConfig = ReturnType<typeof hubConfig>;
