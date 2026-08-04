/** Nest API shapes mirrored from apps/api/src */

export type PrincipalType = 'admin' | 'teacher' | 'student';

export type LoginRequest = {
  identifier: string;
  password: string;
  remember?: boolean;
};

export type LoginResponse = {
  token: string;
  tokenType: 'Bearer';
  principal: { type: PrincipalType; id: string };
  expiresAt: string;
  confirmedAt: string | null;
};

export type MeResponse = {
  principal: { type: PrincipalType; id: string };
  session: {
    id: string;
    issuedAt: string;
    expiresAt: string;
    confirmedAt: string | null;
  };
};

export type CursorPage<T> = {
  items: T[];
  nextAfterId: string | null;
};

export type AuthorizationSystemState = {
  enforcementMode: string;
  globalVersion: string;
  catalogVersion: string;
  updatedAt: string;
};

export type JobTitle = {
  id: string;
  jobTitleKey: string;
  principalType: PrincipalType;
  displayName: string;
  primaryRoleId: string;
  status: string;
  isProtected: boolean;
  rowVersion: string;
};

export type Role = {
  id: string;
  roleKey: string;
  principalType: PrincipalType;
  displayName: string;
  roleKind: string;
  status: string;
  validFrom: string;
  expiresAt: string | null;
  isSuperAdministrator: boolean;
  isProtected: boolean;
  rowVersion: string;
};

export type Principal = {
  principalType: PrincipalType;
  principalId: string;
  primaryJobTitleId: string | null;
  authorizationStatus: string;
  isProtected: boolean;
  authorizationVersion: string;
  rowVersion: string;
};

export type AuditEvent = {
  id: string;
  occurredAt: string;
  category: string;
  eventType: string;
  outcome: string;
  actorPrincipalType: string | null;
  actorPrincipalId: string | null;
  subjectPrincipalType: string | null;
  subjectPrincipalId: string | null;
  targetType: string | null;
  targetKey: string | null;
  reasonCode: string | null;
  requestId: string | null;
  beforeState: unknown;
  afterState: unknown;
  metadata: unknown;
  schemaVersion: number;
};

export type PersonListItem = {
  id: string;
  code: string | null;
  name: string;
  user_name: string;
  phone: string;
  active: boolean;
  role: string | null;
  role_id: string | null;
};

export type Department = {
  id: string;
  name: string;
  active: boolean;
  locale: string;
};

export type CrudListQuery = {
  page?: number;
  limit?: number;
  per_page?: number;
};

export type ApiErrorBody = {
  statusCode?: number;
  message?: string | string[];
  error?: string;
};
