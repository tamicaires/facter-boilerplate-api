export * from './env.config';
export * from './jwt.config';
export * from './app.config';

import { jwtConfig } from './jwt.config';
import { appConfig } from './app.config';

export const configLoad = [jwtConfig, appConfig];
