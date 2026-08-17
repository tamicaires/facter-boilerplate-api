export * from './env.config';
export * from './app.config';
export * from './throttle.config';
export * from './hub.config';

import { appConfig } from './app.config';
import { throttleConfig } from './throttle.config';
import { hubConfig } from './hub.config';

export const configLoad = [appConfig, throttleConfig, hubConfig];
