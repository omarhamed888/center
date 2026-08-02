import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type {
  AuthorizationAssignmentSnapshot,
  AuthorizationResolverInput,
  PrincipalExceptionSnapshot,
  PrincipalType,
  RoleDecisionSnapshot,
  ScopeDefinitionSnapshot,
  ScopeValueSnapshot,
} from '../domain/authorization.types';

type Queryable = Pick<DataSource | EntityManager, 'query'>;
type Raw = Record<string, unknown>;

const epoch = (value: unknown): number | null => value === null ? null : new Date(value as string | Date).getTime();
const text = (value: unknown): string => String(value);

@Injectable()
export class AuthorizationSnapshotRepository {
  constructor(private readonly source: DataSource) {}

  async load(
    principalType: PrincipalType,
    principalId: string,
    resourceKey: string,
    actionKey: string,
    nowEpochMs: number,
    queryable: Queryable = this.source,
  ): Promise<AuthorizationResolverInput | null> {
    const targets = await queryable.query(`SELECT
      r.id resource_id, r.status resource_status, a.id action_id, a.status action_status,
      ra.id resource_action_id, ra.status resource_action_status
      FROM authz_resources r
      JOIN authz_resource_actions ra ON ra.resource_id = r.id
      JOIN authz_actions a ON a.id = ra.action_id
      WHERE BINARY r.resource_key = BINARY ? AND BINARY a.action_key = BINARY ? LIMIT 1`, [resourceKey, actionKey]) as Raw[];
    if (targets.length !== 1) return null;
    const target = targets[0];

    const principals = await queryable.query(`SELECT principal_type, principal_id, authorization_status, primary_job_title_id
      FROM authz_principals WHERE principal_type = ? AND principal_id = ? LIMIT 1`, [principalType, principalId]) as Raw[];
    if (principals.length !== 1) return null;
    const principal = principals[0];

    const pathRows = await queryable.query(`SELECT ancestor_resource_id
      FROM authz_resource_closure WHERE descendant_resource_id = ? ORDER BY depth ASC LIMIT 64`, [target.resource_id]) as Raw[];
    if (pathRows.length === 0) return null;
    const scopeRows = await queryable.query(`SELECT sd.id scope_definition_id, sd.scope_key, sd.provider_key, sd.value_kind, sd.status
      FROM authz_resource_action_scopes ras JOIN authz_scope_definitions sd ON sd.id = ras.scope_definition_id
      WHERE ras.resource_action_id = ? ORDER BY sd.scope_key, sd.id LIMIT 64`, [target.resource_action_id]) as Raw[];
    const assignmentRows = await queryable.query(`SELECT pra.*, r.principal_type role_principal_type, r.role_kind, r.status role_status,
      r.valid_from role_valid_from, r.expires_at role_expires_at, r.is_super_administrator,
      jt.id loaded_job_title_id, jt.principal_type job_principal_type, jt.primary_role_id, jt.status job_status
      FROM authz_principal_role_assignments pra
      JOIN authz_roles r ON r.id = pra.role_id
      LEFT JOIN authz_job_titles jt ON jt.id = pra.job_title_id
      WHERE pra.principal_type = ? AND pra.principal_id = ? ORDER BY pra.id LIMIT 2048`, [principalType, principalId]) as Raw[];
    const assignmentIds = assignmentRows.map((row) => text(row.id));
    const assignmentScopes = assignmentIds.length === 0 ? [] : await queryable.query(`SELECT asv.assignment_id, asv.scope_definition_id,
      sd.scope_key, sd.provider_key, asv.scope_value FROM authz_assignment_scope_values asv
      JOIN authz_scope_definitions sd ON sd.id = asv.scope_definition_id
      WHERE asv.assignment_id IN (${assignmentIds.map(() => '?').join(',')}) ORDER BY asv.assignment_id, sd.scope_key, asv.scope_value LIMIT 2048`, assignmentIds) as Raw[];
    const roleIds = [...new Set(assignmentRows.map((row) => text(row.role_id)))];
    const resourcePath = pathRows.map((row) => text(row.ancestor_resource_id));
    const decisions = roleIds.length === 0 ? [] : await queryable.query(`SELECT rd.role_id, ra.resource_id, ra.action_id, rd.effect
      FROM authz_role_decisions rd JOIN authz_resource_actions ra ON ra.id = rd.resource_action_id
      WHERE rd.role_id IN (${roleIds.map(() => '?').join(',')}) AND ra.action_id = ?
      AND ra.resource_id IN (${resourcePath.map(() => '?').join(',')}) ORDER BY rd.role_id, ra.resource_id LIMIT 2048`,
    [...roleIds, target.action_id, ...resourcePath]) as Raw[];
    const exceptionRows = await queryable.query(`SELECT * FROM authz_principal_exceptions
      WHERE principal_type = ? AND principal_id = ? AND resource_action_id = ? ORDER BY id LIMIT 2048`,
    [principalType, principalId, target.resource_action_id]) as Raw[];
    const exceptionIds = exceptionRows.map((row) => text(row.id));
    const exceptionScopes = exceptionIds.length === 0 ? [] : await queryable.query(`SELECT esv.exception_id, esv.scope_definition_id,
      sd.scope_key, sd.provider_key, esv.scope_value FROM authz_exception_scope_values esv
      JOIN authz_scope_definitions sd ON sd.id = esv.scope_definition_id
      WHERE esv.exception_id IN (${exceptionIds.map(() => '?').join(',')}) ORDER BY esv.exception_id, sd.scope_key, esv.scope_value LIMIT 2048`, exceptionIds) as Raw[];

    const scopeValues = (rows: Raw[], ownerColumn: string, ownerId: string): ScopeValueSnapshot[] => rows
      .filter((row) => text(row[ownerColumn]) === ownerId)
      .map((row) => ({ scopeDefinitionId: text(row.scope_definition_id), scopeKey: text(row.scope_key), providerKey: text(row.provider_key), value: text(row.scope_value) }));
    const assignments: AuthorizationAssignmentSnapshot[] = assignmentRows.map((row) => ({
      assignmentId: text(row.id), principalType: text(row.principal_type) as PrincipalType, principalId: text(row.principal_id),
      roleId: text(row.role_id), assignmentKind: text(row.assignment_kind) as 'primary' | 'additional',
      jobTitleId: row.job_title_id === null ? null : text(row.job_title_id), validFromEpochMs: epoch(row.valid_from)!,
      expiresAtEpochMs: epoch(row.expires_at), revokedAtEpochMs: epoch(row.revoked_at),
      role: { roleId: text(row.role_id), principalType: text(row.role_principal_type) as PrincipalType,
        roleKind: text(row.role_kind) as 'job_title_primary' | 'additional', status: text(row.role_status) as 'active' | 'inactive',
        validFromEpochMs: epoch(row.role_valid_from)!, expiresAtEpochMs: epoch(row.role_expires_at), isSuperAdministrator: Boolean(row.is_super_administrator) },
      jobTitle: row.loaded_job_title_id === null ? null : { jobTitleId: text(row.loaded_job_title_id),
        principalType: text(row.job_principal_type) as PrincipalType, primaryRoleId: text(row.primary_role_id), status: text(row.job_status) as 'active' | 'inactive' },
      scopeValues: scopeValues(assignmentScopes, 'assignment_id', text(row.id)),
    }));
    const principalExceptions: PrincipalExceptionSnapshot[] = exceptionRows.map((row) => ({
      exceptionId: text(row.id), principalType: text(row.principal_type) as PrincipalType, principalId: text(row.principal_id),
      resourceActionId: text(row.resource_action_id), effect: text(row.effect) as 'allow' | 'deny',
      validFromEpochMs: epoch(row.valid_from)!, expiresAtEpochMs: epoch(row.expires_at), revokedAtEpochMs: epoch(row.revoked_at),
      scopeValues: scopeValues(exceptionScopes, 'exception_id', text(row.id)),
    }));

    return {
      nowEpochMs,
      principal: { principalType, principalId, authorizationStatus: text(principal.authorization_status) as 'active' | 'suspended',
        primaryJobTitleId: principal.primary_job_title_id === null ? null : text(principal.primary_job_title_id) },
      target: { resourceId: text(target.resource_id), actionId: text(target.action_id), resourceActionId: text(target.resource_action_id),
        resourceStatus: text(target.resource_status) as 'active' | 'inactive', actionStatus: text(target.action_status) as 'active' | 'inactive',
        resourceActionStatus: text(target.resource_action_status) as 'active' | 'inactive', applicable: true,
        requiredScopes: scopeRows.map((row): ScopeDefinitionSnapshot => ({ scopeDefinitionId: text(row.scope_definition_id), scopeKey: text(row.scope_key),
          providerKey: text(row.provider_key), valueKind: text(row.value_kind) as ScopeDefinitionSnapshot['valueKind'], status: text(row.status) as 'active' | 'inactive' })) },
      resourcePath,
      assignments,
      roleDecisions: decisions.map((row): RoleDecisionSnapshot => ({ roleId: text(row.role_id), resourceId: text(row.resource_id), actionId: text(row.action_id), effect: text(row.effect) as 'allow' | 'deny' })),
      principalExceptions,
    };
  }
}
