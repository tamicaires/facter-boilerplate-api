import { registerAs } from '@nestjs/config';
import { getEnv } from './env.config';

export const jwtConfig = registerAs('jwt', () => {
  const env = getEnv();

  return {
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
    refreshSecret: env.JWT_REFRESH_SECRET || env.JWT_SECRET,
    refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
  };
});

export type JwtConfig = ReturnType<typeof jwtConfig>;
