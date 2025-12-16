import { SetMetadata } from '@nestjs/common';
import { Action, Subject } from '../../auth/casl/casl.types';

export const PERMISSION_KEY = 'required_permission';

export interface RequiredPermission {
  action: Action;
  subject: Subject;
}

export const RequirePermission = (action: Action, subject: Subject) =>
  SetMetadata(PERMISSION_KEY, { action, subject } as RequiredPermission);
