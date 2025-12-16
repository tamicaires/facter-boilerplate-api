import { registerAs } from '@nestjs/config';

export const throttleConfig = registerAs('throttle', () => ({
  global: {
    ttl: parseInt(process.env.THROTTLE_TTL || '60000', 10),
    limit: parseInt(process.env.THROTTLE_LIMIT || '100', 10),
  },
  auth: {
    ttl: parseInt(process.env.THROTTLE_AUTH_TTL || '60000', 10),
    limit: parseInt(process.env.THROTTLE_AUTH_LIMIT || '5', 10),
  },
  forgotPassword: {
    ttl: parseInt(process.env.THROTTLE_FORGOT_TTL || '300000', 10),
    limit: parseInt(process.env.THROTTLE_FORGOT_LIMIT || '3', 10),
  },
}));

export interface ThrottleConfig {
  global: { ttl: number; limit: number };
  auth: { ttl: number; limit: number };
  forgotPassword: { ttl: number; limit: number };
}
