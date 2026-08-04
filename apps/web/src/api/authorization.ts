import { apiFetch } from './client';
import type {
  AuditEvent,
  AuthorizationSystemState,
  CursorPage,
  JobTitle,
  Principal,
  PrincipalType,
  Role,
} from './types';

export function getSystemState() {
  return apiFetch<AuthorizationSystemState>('/authorization/system-state');
}

export function listJobTitles(query?: { limit?: number; afterId?: string }) {
  return apiFetch<CursorPage<JobTitle>>('/authorization/job-titles', { query });
}

export function listRoles(query?: { limit?: number; afterId?: string }) {
  return apiFetch<CursorPage<Role>>('/authorization/roles', { query });
}

export function listPrincipals(query?: {
  limit?: number;
  afterId?: string;
  principalType?: PrincipalType;
}) {
  return apiFetch<CursorPage<Principal>>('/authorization/principals', { query });
}

export function listAuditEvents(query?: { limit?: number; afterId?: string }) {
  return apiFetch<CursorPage<AuditEvent>>('/authorization/audit-events', { query });
}
