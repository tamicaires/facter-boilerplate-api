import { z } from 'zod';

const envSchema = z.object({
  // App
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().default(3001),

  // Database
  DATABASE_URL: z.string().url(),

  // Hub Integration (required)
  HUB_API_URL: z.string().url('HUB_API_URL must be a valid URL'),
  HUB_CLIENT_ID: z.string().min(1, 'HUB_CLIENT_ID is required'),
  HUB_CLIENT_SECRET: z.string().min(32, 'HUB_CLIENT_SECRET must be at least 32 characters'),
  HUB_WEBHOOK_SECRET: z.string().min(32, 'HUB_WEBHOOK_SECRET must be at least 32 characters'),
  HUB_PRODUCT_ID: z.string().min(1, 'HUB_PRODUCT_ID is required'),

  // Redis (optional in dev, required in production)
  REDIS_URL: z.string().url().optional(),

  // Frontend URL (for CORS)
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
});

export type EnvConfig = z.infer<typeof envSchema>;

let cachedEnv: EnvConfig | null = null;

export function validateEnv(): EnvConfig {
  if (cachedEnv) return cachedEnv;

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error('❌ Invalid environment variables:');
    console.error(result.error.format());
    process.exit(1);
  }

  cachedEnv = result.data;
  return cachedEnv;
}

export function getEnv(): EnvConfig {
  if (!cachedEnv) {
    return validateEnv();
  }
  return cachedEnv;
}
