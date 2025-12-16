export type Action = 'manage' | 'create' | 'read' | 'update' | 'delete';

export type Subject =
  | 'all'
  | 'User'
  | 'Company'
  | 'Membership'
  | 'Role'
  | 'Permission'
  | 'RefreshToken';

export interface RawPermission {
  action: string;
  subject: string;
  conditions?: Record<string, unknown>;
}
