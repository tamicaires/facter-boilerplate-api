export * from './env.config';
export * from './jwt.config';
export * from './app.config';
export * from './mail.config';

import { jwtConfig } from './jwt.config';
import { appConfig } from './app.config';
import { mailConfig } from './mail.config';

export const configLoad = [jwtConfig, appConfig, mailConfig];
