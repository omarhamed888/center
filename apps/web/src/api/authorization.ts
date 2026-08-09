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

export type CatalogCell = {
  id: string;
  resourceId: string;
  actionId: string;
  permissionKey: string;
  status: string;
  rowVersion: string;
};

export type RoleDetail = Role & {
  decisions: Array<{ resourceActionId: string; effect: 'allow' | 'deny'; rowVersion: string }>;
};

export function listCatalogCells(query?: { limit?: number; afterId?: string }) {
  return apiFetch<CursorPage<CatalogCell>>('/authorization/catalog/cells', { query });
}

export async function listAllCatalogCells(): Promise<CatalogCell[]> {
  const items: CatalogCell[] = [];
  let afterId: string | undefined;
  do {
    const page = await listCatalogCells({ limit: 100, afterId });
    items.push(...page.items);
    afterId = page.nextAfterId ?? undefined;
  } while (afterId);
  return items;
}

export function getRole(id: string) {
  return apiFetch<RoleDetail>(`/authorization/roles/${id}`);
}

export function setRoleDecision(body: {
  roleId: string;
  resourceActionId: string;
  effect: 'allow' | 'deny';
  expectedGlobalVersion: string;
  expectedRoleVersion: string;
  reasonCode: string;
}) {
  return apiFetch<void>('/authorization/commands/set-role-decision', {
    method: 'POST',
    body,
  });
}

export type CheckCellsResult = {
  results: Array<{ resourceKey: string; actionKey: 'view'; allowed: boolean }>;
};

/** Batch view-cell resolve for the current session principal (nav gating). */
export function checkCells(cells: Array<{ resourceKey: string; actionKey: 'view' }>) {
  return apiFetch<CheckCellsResult>('/authorization/check-cells', {
    method: 'POST',
    body: { cells },
  });
}
