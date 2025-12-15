import { registerAs } from '@nestjs/config';
import { getEnv } from './env.config';

export const appConfig = registerAs('app', () => {
  const env = getEnv();

  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    frontendUrl: env.FRONTEND_URL,
    isDevelopment: env.NODE_ENV === 'development',
    isProduction: env.NODE_ENV === 'production',
    isTest: env.NODE_ENV === 'test',
  };
});

export type AppConfig = ReturnType<typeof appConfig>;
