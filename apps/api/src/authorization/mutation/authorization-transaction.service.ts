import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DataSource, QueryRunner } from 'typeorm';
import { assertValidAuditIdentifiers, AuthorizationAuditWriter } from '../audit/authorization-audit.writer';
import { AUTHORIZATION_VERSION_CACHE, AuthorizationVersionCachePort } from '../cache/authorization-version-cache.port';
import { AUTHORIZATION_RESOLVER_LIMITS } from '../domain/authorization-resolver';
import type { PrincipalType, ScopeContributionPlan, ScopeDimensionPlan } from '../domain/authorization.types';
import {
  AUTHORIZATION_MUTATION_AUTHORITY,
  AuthorizationMutationAuthorityPort,
  AuthorizationMutationOperation,
  scopePlanIsSubset,
} from './authorization-mutation-authority.port';

const MAX_AFFECTED_PRINCIPALS = AUTHORIZATION_RESOLVER_LIMITS.contributions;
const canonicalId = /^[1-9][0-9]*$/;
const MAX_UINT64 = 18_446_744_073_709_551_615n;
type PrincipalRef = { principalType: PrincipalType; principalId: string };
type Raw = Record<string, unknown>;

export interface AssignmentExposureWindow {
  readonly authorizationStatus: 'active' | 'suspended';
  readonly validFromEpochMs: number;
  readonly expiresAtEpochMs: number | null;
  readonly revokedAtEpochMs: number | null;
}

/** Suspended principals require a separate reactivation operation; current and scheduled active holders do not. */
export function assignmentCanBecomeEffectiveWithoutReauthorization(candidate: AssignmentExposureWindow, cutoffEpochMs: number): boolean {
  return Number.isSafeInteger(cutoffEpochMs) && cutoffEpochMs >= 0
    && Number.isSafeInteger(candidate.validFromEpochMs) && candidate.validFromEpochMs >= 0
    && (candidate.expiresAtEpochMs === null || (Number.isSafeInteger(candidate.expiresAtEpochMs)
      && candidate.expiresAtEpochMs > cutoffEpochMs && candidate.expiresAtEpochMs > candidate.validFromEpochMs))
    && candidate.revokedAtEpochMs === null
    && candidate.authorizationStatus === 'active';
}

export class AuthorizationMutationError extends Error {
  constructor(readonly code: 'not_authorized' | 'scope_escalation' | 'version_conflict' | 'protected_target'
  | 'self_lockout' | 'last_super_administrator' | 'fanout_limit' | 'not_found' | 'invalid_target' | 'invalid_command') {
    super(code);
  }
}

interface MutationBase {
  readonly actor: PrincipalRef;
  readonly expectedGlobalVersion: string;
  readonly reasonCode: string;
  readonly requestId?: string;
}

export interface ChangePrimaryJobTitleCommand extends MutationBase {
  readonly subject: PrincipalRef;
  readonly newJobTitleId: string;
  readonly expectedPrincipalVersion: string;
}

export interface SetRoleDecisionCommand extends MutationBase {
  readonly roleId: string;
  readonly resourceActionId: string;
  readonly effect: 'allow' | 'deny';
  readonly expectedRoleVersion: string;
}

export interface SuspendPrincipalCommand extends MutationBase {
  readonly subject: PrincipalRef;
  readonly expectedPrincipalVersion: string;
}

export interface RevokeAssignmentCommand extends MutationBase {
  readonly subject: PrincipalRef;
  readonly assignmentId: string;
  readonly expectedPrincipalVersion: string;
}

@Injectable()
export class AuthorizationTransactionService {
  constructor(
    private readonly source: DataSource,
    private readonly audit: AuthorizationAuditWriter,
    @Inject(AUTHORIZATION_MUTATION_AUTHORITY) private readonly authority: AuthorizationMutationAuthorityPort,
    @Inject(AUTHORIZATION_VERSION_CACHE) private readonly cache: AuthorizationVersionCachePort,
  ) {}

  async changePrimaryJobTitle(command: ChangePrimaryJobTitleCommand): Promise<void> {
    this.validateBase(command, [command.subject, command.actor], [command.newJobTitleId, command.expectedPrincipalVersion]);
    const runner = await this.begin();
    let committed = false;
    try {
      const state = await this.lockState(runner, command.expectedGlobalVersion);
      await this.lockPrincipal(runner, command.actor);
      const subject = await this.lockPrincipal(runner, command.subject);
      this.expectVersion(subject.authorization_version, command.expectedPrincipalVersion);
      if (Boolean(subject.is_protected)) throw new AuthorizationMutationError('protected_target');
      if (this.samePrincipal(command.actor, command.subject)) throw new AuthorizationMutationError('self_lockout');

      const preAssignments = await runner.query(`SELECT role_id FROM authz_principal_role_assignments
        WHERE principal_type = ? AND principal_id = ? AND revoked_at IS NULL ORDER BY id LIMIT ${MAX_AFFECTED_PRINCIPALS + 1}`,
      [command.subject.principalType, command.subject.principalId]) as Raw[];
      if (preAssignments.length > MAX_AFFECTED_PRINCIPALS) throw new AuthorizationMutationError('fanout_limit');
      const jobTitleIds = [...new Set([subject.primary_job_title_id, command.newJobTitleId].filter((id) => id !== null).map(String))].sort(this.numericSort);
      const jobTitles = await runner.query(`SELECT * FROM authz_job_titles WHERE id IN (${jobTitleIds.map(() => '?').join(',')}) ORDER BY id FOR UPDATE`, jobTitleIds) as Raw[];
      const newJobTitle = jobTitles.find((row) => String(row.id) === command.newJobTitleId);
      if (!newJobTitle || newJobTitle.status !== 'active' || newJobTitle.principal_type !== command.subject.principalType) {
        throw new AuthorizationMutationError('invalid_target');
      }
      const roleId = String(newJobTitle.primary_role_id);
      const roleIds = [...new Set([...preAssignments.map((row) => String(row.role_id)), roleId])].sort(this.numericSort);
      const roles = await runner.query(`SELECT * FROM authz_roles WHERE id IN (${roleIds.map(() => '?').join(',')}) ORDER BY id FOR UPDATE`, roleIds) as Raw[];
      const newRole = roles.find((row) => String(row.id) === roleId);
      if (!newRole || newRole.status !== 'active' || newRole.role_kind !== 'job_title_primary'
        || newRole.expires_at !== null || new Date(newRole.valid_from as string | Date) > state.occurredAt) {
        throw new AuthorizationMutationError('invalid_target');
      }
      const assignments = await runner.query(`SELECT a.*, r.is_super_administrator FROM authz_principal_role_assignments a
        JOIN authz_roles r ON r.id = a.role_id WHERE a.principal_type = ? AND a.principal_id = ? AND a.revoked_at IS NULL
        ORDER BY a.id LIMIT ${MAX_AFFECTED_PRINCIPALS + 1} FOR UPDATE`, [command.subject.principalType, command.subject.principalId]) as Raw[];
      if (assignments.length > MAX_AFFECTED_PRINCIPALS) throw new AuthorizationMutationError('fanout_limit');
      const exceptionRows = await runner.query(`SELECT id FROM authz_principal_exceptions WHERE principal_type = ? AND principal_id = ?
        AND revoked_at IS NULL AND valid_from <= ? AND (expires_at IS NULL OR expires_at > ?)
        ORDER BY id LIMIT ${MAX_AFFECTED_PRINCIPALS + 1} FOR UPDATE`,
      [command.subject.principalType, command.subject.principalId, state.occurredAt, state.occurredAt]) as Raw[];
      if (exceptionRows.length > MAX_AFFECTED_PRINCIPALS) throw new AuthorizationMutationError('fanout_limit');

      const impact = [this.principalImpact(command.subject)];
      await this.assertAuthority(runner, command, 'change_primary_job_title', command.subject,
        `job_title:${command.newJobTitleId}`, state.occurredAt, impact, true);
      const previousPrimary = assignments.find((row) => row.assignment_kind === 'primary');
      if (subject.primary_job_title_id !== null && (!previousPrimary
        || String(previousPrimary.job_title_id) !== String(subject.primary_job_title_id)
        || new Date(previousPrimary.valid_from as string | Date) > state.occurredAt)) throw new AuthorizationMutationError('invalid_target');
      const replacingSuper = Boolean(previousPrimary?.is_super_administrator) && !Boolean(newRole.is_super_administrator);
      if (replacingSuper) await this.assertAnotherSuperAdministrator(runner, command.subject, state.occurredAt);

      if (previousPrimary) await runner.query(`UPDATE authz_principal_role_assignments SET revoked_at = ?, revoke_reason = ?, row_version = row_version + 1 WHERE id = ?`,
      [state.occurredAt, command.reasonCode, previousPrimary.id]);
      await runner.query(`INSERT INTO authz_principal_role_assignments
        (principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at)
        VALUES (?,?,?,'primary',?,?,NULL,NULL,NULL,1,?)`,
      [command.subject.principalType, command.subject.principalId, roleId, command.newJobTitleId, state.occurredAt, state.occurredAt]);
      await runner.query(`UPDATE authz_principals SET primary_job_title_id = ?, authorization_version = authorization_version + 1,
        row_version = row_version + 1, updated_at = ? WHERE principal_type = ? AND principal_id = ?`,
      [command.newJobTitleId, state.occurredAt, command.subject.principalType, command.subject.principalId]);
      await this.bumpGlobal(runner, state.occurredAt);
      await this.audit.append(runner, {
        transactionId: state.transactionId, occurredAt: state.occurredAt, category: 'authorization.mutation', eventType: 'primary_job_title.changed', outcome: 'succeeded',
        actor: command.actor, subject: command.subject, targetType: 'job_title', targetKey: command.newJobTitleId,
        reasonCode: command.reasonCode, requestId: command.requestId,
        beforeState: { primaryJobTitleId: subject.primary_job_title_id }, afterState: { primaryJobTitleId: command.newJobTitleId },
        metadata: { operation: 'change_primary_job_title', changedFields: ['primaryJobTitleId'] },
      });
      await runner.commitTransaction(); committed = true;
    } catch (error) {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      throw error;
    } finally { await runner.release(); }
    if (committed) await this.evict([command.subject]);
  }

  async setRoleDecision(command: SetRoleDecisionCommand): Promise<void> {
    this.validateBase(command, [command.actor], [command.roleId, command.resourceActionId, command.expectedRoleVersion]);
    if (!['allow', 'deny'].includes(command.effect)) throw new AuthorizationMutationError('invalid_command');
    const runner = await this.begin();
    let affected: PrincipalRef[] = [];
    let committed = false;
    try {
      const state = await this.lockState(runner, command.expectedGlobalVersion);
      await this.lockPrincipal(runner, command.actor);
      const preExposure = await this.loadRoleExposure(runner, command.roleId, state.occurredAt, false);
      affected = this.distinctPrincipals(preExposure);
      if (command.effect === 'deny' && preExposure.some((row) => this.samePrincipal(
        { principalType: String(row.principal_type) as PrincipalType, principalId: String(row.principal_id) }, command.actor)
        && new Date(row.valid_from as string | Date) <= state.occurredAt)) {
        throw new AuthorizationMutationError('self_lockout');
      }
      for (const principal of this.sortedPrincipals(affected).filter((item) => !this.samePrincipal(item, command.actor))) await this.lockPrincipal(runner, principal);

      const roles = await runner.query('SELECT * FROM authz_roles WHERE id = ? FOR UPDATE', [command.roleId]) as Raw[];
      if (roles.length !== 1) throw new AuthorizationMutationError('not_found');
      this.expectVersion(roles[0].row_version, command.expectedRoleVersion);
      if (roles[0].status !== 'active' || new Date(roles[0].valid_from as string | Date) > state.occurredAt
        || (roles[0].expires_at !== null && new Date(roles[0].expires_at as string | Date) <= state.occurredAt)) throw new AuthorizationMutationError('invalid_target');
      if (Boolean(roles[0].is_protected) && !Boolean(roles[0].is_super_administrator)) throw new AuthorizationMutationError('protected_target');
      const cells = await runner.query(`SELECT ra.id, ra.status resource_action_status, r.parent_resource_id, r.status resource_status, a.status action_status
        FROM authz_resource_actions ra JOIN authz_resources r ON r.id = ra.resource_id JOIN authz_actions a ON a.id = ra.action_id
        WHERE ra.id = ? FOR UPDATE`, [command.resourceActionId]) as Raw[];
      if (cells.length !== 1) throw new AuthorizationMutationError('not_found');
      if (cells[0].resource_action_status !== 'active' || cells[0].resource_status !== 'active' || cells[0].action_status !== 'active') {
        throw new AuthorizationMutationError('invalid_target');
      }
      if (Boolean(roles[0].is_super_administrator) && (command.effect !== 'allow' || cells[0].parent_resource_id !== null)) {
        throw new AuthorizationMutationError('protected_target');
      }
      const previousRows = await runner.query('SELECT effect FROM authz_role_decisions WHERE role_id = ? AND resource_action_id = ? FOR UPDATE',
        [command.roleId, command.resourceActionId]) as Raw[];
      const broadens = command.effect === 'allow' && previousRows[0]?.effect !== 'allow';
      const assignments = await this.loadRoleExposure(runner, command.roleId, state.occurredAt, true);
      if (JSON.stringify(assignments.map((row) => String(row.id))) !== JSON.stringify(preExposure.map((row) => String(row.id)))) {
        throw new AuthorizationMutationError('version_conflict');
      }
      const scopeRows = await this.lockAssignmentScopes(runner, assignments.map((row) => String(row.id)));
      const impact = this.assignmentImpacts(assignments, scopeRows);
      await this.assertAuthority(runner, command, 'set_role_decision', undefined,
        `role:${command.roleId}:cell:${command.resourceActionId}`, state.occurredAt, impact, broadens);

      await runner.query(`INSERT INTO authz_role_decisions (role_id,resource_action_id,effect,row_version,created_at,updated_at)
        VALUES (?,?,?,1,?,?) ON DUPLICATE KEY UPDATE effect = VALUES(effect), row_version = row_version + 1, updated_at = VALUES(updated_at)`,
      [command.roleId, command.resourceActionId, command.effect, state.occurredAt, state.occurredAt]);
      await runner.query('UPDATE authz_roles SET row_version = row_version + 1, updated_at = ? WHERE id = ?', [state.occurredAt, command.roleId]);
      for (const principal of affected) await this.bumpPrincipal(runner, principal, state.occurredAt);
      await this.bumpGlobal(runner, state.occurredAt);
      await this.audit.append(runner, {
        transactionId: state.transactionId, occurredAt: state.occurredAt, category: 'authorization.mutation', eventType: 'role_decision.set', outcome: 'succeeded',
        actor: command.actor, subject: null, targetType: 'role_decision', targetKey: `${command.roleId}:${command.resourceActionId}`,
        reasonCode: command.reasonCode, requestId: command.requestId,
        beforeState: { effect: previousRows[0]?.effect ?? null }, afterState: { effect: command.effect },
        metadata: { operation: 'set_role_decision', count: affected.length },
      });
      await runner.commitTransaction(); committed = true;
    } catch (error) {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      throw error;
    } finally { await runner.release(); }
    if (committed) await this.evict(affected);
  }

  async suspendPrincipal(command: SuspendPrincipalCommand): Promise<void> {
    this.validateBase(command, [command.actor, command.subject], [command.expectedPrincipalVersion]);
    await this.disablePrincipalAccess(command, null);
  }

  async revokeAssignment(command: RevokeAssignmentCommand): Promise<void> {
    this.validateBase(command, [command.actor, command.subject], [command.assignmentId, command.expectedPrincipalVersion]);
    await this.disablePrincipalAccess(command, command.assignmentId);
  }

  private async disablePrincipalAccess(command: SuspendPrincipalCommand | RevokeAssignmentCommand, assignmentId: string | null): Promise<void> {
    const runner = await this.begin();
    let committed = false;
    try {
      const state = await this.lockState(runner, command.expectedGlobalVersion);
      await this.lockPrincipal(runner, command.actor);
      const subject = await this.lockPrincipal(runner, command.subject);
      this.expectVersion(subject.authorization_version, command.expectedPrincipalVersion);
      if (Boolean(subject.is_protected)) throw new AuthorizationMutationError('protected_target');
      if (this.samePrincipal(command.actor, command.subject)) throw new AuthorizationMutationError('self_lockout');

      const preAssignments = await runner.query(`SELECT role_id, job_title_id FROM authz_principal_role_assignments
        WHERE principal_type = ? AND principal_id = ? AND revoked_at IS NULL ORDER BY id LIMIT ${MAX_AFFECTED_PRINCIPALS + 1}`,
      [command.subject.principalType, command.subject.principalId]) as Raw[];
      if (preAssignments.length > MAX_AFFECTED_PRINCIPALS) throw new AuthorizationMutationError('fanout_limit');
      const jobTitleIds = [...new Set(preAssignments.map((row) => row.job_title_id).filter((id) => id !== null).map(String))].sort(this.numericSort);
      const roleIds = [...new Set(preAssignments.map((row) => String(row.role_id)))].sort(this.numericSort);
      if (jobTitleIds.length) await runner.query(`SELECT id FROM authz_job_titles WHERE id IN (${jobTitleIds.map(() => '?').join(',')}) ORDER BY id FOR UPDATE`, jobTitleIds);
      if (roleIds.length) await runner.query(`SELECT id FROM authz_roles WHERE id IN (${roleIds.map(() => '?').join(',')}) ORDER BY id FOR UPDATE`, roleIds);
      const assignments = await runner.query(`SELECT a.*, r.is_super_administrator, r.status role_status,
        r.valid_from role_valid_from, r.expires_at role_expires_at, jt.status job_status, jt.primary_role_id job_primary_role_id
        FROM authz_principal_role_assignments a
        JOIN authz_roles r ON r.id = a.role_id
        LEFT JOIN authz_job_titles jt ON jt.id = a.job_title_id AND jt.principal_type = a.principal_type
        WHERE a.principal_type = ? AND a.principal_id = ? AND a.revoked_at IS NULL
        ORDER BY a.id LIMIT ${MAX_AFFECTED_PRINCIPALS + 1} FOR UPDATE`, [command.subject.principalType, command.subject.principalId]) as Raw[];
      if (assignments.length > MAX_AFFECTED_PRINCIPALS) throw new AuthorizationMutationError('fanout_limit');
      const exceptionRows = await runner.query(`SELECT id FROM authz_principal_exceptions WHERE principal_type = ? AND principal_id = ?
        AND revoked_at IS NULL AND valid_from <= ? AND (expires_at IS NULL OR expires_at > ?)
        ORDER BY id LIMIT ${MAX_AFFECTED_PRINCIPALS + 1} FOR UPDATE`,
      [command.subject.principalType, command.subject.principalId, state.occurredAt, state.occurredAt]) as Raw[];
      if (exceptionRows.length > MAX_AFFECTED_PRINCIPALS) throw new AuthorizationMutationError('fanout_limit');
      const selected = assignmentId === null ? null : assignments.find((row) => String(row.id) === assignmentId);
      if (assignmentId !== null && !selected) throw new AuthorizationMutationError('not_found');
      const openAssignments = assignments.filter((row) => assignmentCanBecomeEffectiveWithoutReauthorization({
        authorizationStatus: subject.authorization_status as 'active' | 'suspended',
        validFromEpochMs: new Date(row.valid_from as string | Date).getTime(),
        expiresAtEpochMs: row.expires_at === null ? null : new Date(row.expires_at as string | Date).getTime(),
        revokedAtEpochMs: null,
      }, state.occurredAt.getTime()));
      const impactedAssignments = assignmentId === null ? openAssignments : selected ? [selected] : [];
      const scopeRows = await this.lockAssignmentScopes(runner, impactedAssignments.map((row) => String(row.id)));
      const impact = impactedAssignments.length > 0 ? this.assignmentImpacts(impactedAssignments, scopeRows) : [this.principalImpact(command.subject)];
      const operation: AuthorizationMutationOperation = assignmentId === null ? 'suspend_principal' : 'revoke_assignment';
      await this.assertAuthority(runner, command, operation, command.subject,
        assignmentId ?? `${command.subject.principalType}:${command.subject.principalId}`, state.occurredAt, impact, false);
      const removesSuper = assignmentId === null
        ? assignments.some((row) => this.isEffectiveSuperProjection(row, subject, state.occurredAt))
        : selected !== null && selected !== undefined && this.isEffectiveSuperProjection(selected, subject, state.occurredAt);
      if (removesSuper) await this.assertAnotherSuperAdministrator(runner, command.subject, state.occurredAt);

      if (assignmentId === null) {
        await runner.query(`UPDATE authz_principals SET authorization_status = 'suspended', authorization_version = authorization_version + 1,
          row_version = row_version + 1, updated_at = ? WHERE principal_type = ? AND principal_id = ?`,
        [state.occurredAt, command.subject.principalType, command.subject.principalId]);
      } else {
        await runner.query(`UPDATE authz_principal_role_assignments SET revoked_at = ?, revoke_reason = ?, row_version = row_version + 1 WHERE id = ?`,
        [state.occurredAt, command.reasonCode, assignmentId]);
        await this.bumpPrincipal(runner, command.subject, state.occurredAt);
      }
      await this.bumpGlobal(runner, state.occurredAt);
      await this.audit.append(runner, {
        transactionId: state.transactionId, occurredAt: state.occurredAt, category: 'authorization.mutation',
        eventType: assignmentId === null ? 'principal.suspended' : 'assignment.revoked', outcome: 'succeeded', actor: command.actor,
        subject: command.subject, targetType: assignmentId === null ? 'principal' : 'assignment',
        targetKey: assignmentId ?? `${command.subject.principalType}:${command.subject.principalId}`,
        reasonCode: command.reasonCode, requestId: command.requestId,
        beforeState: assignmentId === null ? { authorizationStatus: subject.authorization_status } : { revokedAt: null },
        afterState: assignmentId === null ? { authorizationStatus: 'suspended' } : { revokedAt: state.occurredAt.toISOString() },
        metadata: { operation, changedFields: [assignmentId === null ? 'authorizationStatus' : 'revokedAt'] },
      });
      await runner.commitTransaction(); committed = true;
    } catch (error) {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      throw error;
    } finally { await runner.release(); }
    if (committed) await this.evict([command.subject]);
  }

  private validateBase(command: MutationBase, principals: readonly PrincipalRef[], ids: readonly string[]): void {
    try { assertValidAuditIdentifiers(command.reasonCode, command.requestId); } catch { throw new AuthorizationMutationError('invalid_command'); }
    if (Object.prototype.hasOwnProperty.call(command, 'requestId') && typeof command.requestId !== 'string') {
      throw new AuthorizationMutationError('invalid_command');
    }
    if (![command.expectedGlobalVersion, ...ids, ...principals.map((principal) => principal.principalId)].every(this.validId)) {
      throw new AuthorizationMutationError('invalid_command');
    }
    if (principals.some((principal) => !['admin', 'teacher', 'student'].includes(principal.principalType))) {
      throw new AuthorizationMutationError('invalid_command');
    }
  }

  private async begin(): Promise<QueryRunner> {
    const runner = this.source.createQueryRunner();
    await runner.connect();
    await runner.startTransaction('READ COMMITTED');
    return runner;
  }

  private async lockState(runner: QueryRunner, expectedGlobalVersion: string): Promise<{ occurredAt: Date; transactionId: Buffer }> {
    const rows = await runner.query('SELECT global_version, UTC_TIMESTAMP(3) occurred_at FROM authz_system_state WHERE singleton_id = 1 FOR UPDATE') as Raw[];
    if (rows.length !== 1) throw new AuthorizationMutationError('not_found');
    this.expectVersion(rows[0].global_version, expectedGlobalVersion);
    return { occurredAt: new Date(rows[0].occurred_at as string | Date), transactionId: randomBytes(16) };
  }

  private async lockPrincipal(runner: QueryRunner, principal: PrincipalRef): Promise<Raw> {
    const rows = await runner.query('SELECT * FROM authz_principals WHERE principal_type = ? AND principal_id = ? FOR UPDATE',
      [principal.principalType, principal.principalId]) as Raw[];
    if (rows.length !== 1) throw new AuthorizationMutationError('not_found');
    return rows[0];
  }

  private async lockAssignmentScopes(runner: QueryRunner, assignmentIds: readonly string[]): Promise<Raw[]> {
    if (assignmentIds.length === 0) return [];
    const rows = await runner.query(`SELECT asv.assignment_id, sd.scope_key, sd.provider_key, sd.status, asv.scope_value
      FROM authz_assignment_scope_values asv JOIN authz_scope_definitions sd ON sd.id = asv.scope_definition_id
      WHERE asv.assignment_id IN (${assignmentIds.map(() => '?').join(',')})
      ORDER BY asv.assignment_id, sd.scope_key, asv.scope_value LIMIT ${AUTHORIZATION_RESOLVER_LIMITS.inputRows + 1} FOR UPDATE`, [...assignmentIds]) as unknown as Raw[];
    if (rows.length > AUTHORIZATION_RESOLVER_LIMITS.inputRows) throw new AuthorizationMutationError('fanout_limit');
    return rows;
  }

  private async loadRoleExposure(runner: QueryRunner, roleId: string, cutoff: Date, lock: boolean): Promise<Raw[]> {
    const rows = await runner.query(`SELECT a.id, a.principal_type, a.principal_id, a.valid_from
      FROM authz_principal_role_assignments a
      JOIN authz_principals p ON p.principal_type = a.principal_type AND p.principal_id = a.principal_id
      JOIN authz_roles r ON r.id = a.role_id
      LEFT JOIN authz_job_titles jt ON jt.id = a.job_title_id AND jt.principal_type = a.principal_type
      WHERE a.role_id = ? AND a.revoked_at IS NULL AND (a.expires_at IS NULL OR a.expires_at > ?)
      AND p.authorization_status = 'active'
      AND r.status = 'active' AND r.valid_from <= ? AND (r.expires_at IS NULL OR r.expires_at > ?)
      AND (r.expires_at IS NULL OR a.valid_from < r.expires_at)
      AND ((a.assignment_kind = 'additional' AND r.role_kind = 'additional') OR
        (a.assignment_kind = 'primary' AND r.role_kind = 'job_title_primary'
          AND a.job_title_id = p.primary_job_title_id AND jt.status = 'active' AND jt.primary_role_id = a.role_id))
      ORDER BY a.principal_type, a.principal_id, a.id LIMIT ${MAX_AFFECTED_PRINCIPALS + 1}${lock ? ' FOR UPDATE' : ''}`,
    [roleId, cutoff, cutoff, cutoff]) as Raw[];
    if (rows.length > MAX_AFFECTED_PRINCIPALS) throw new AuthorizationMutationError('fanout_limit');
    return rows;
  }

  private assignmentImpacts(assignments: readonly Raw[], scopeRows: readonly Raw[]): ScopeContributionPlan[] {
    const impacts = assignments.map((assignment) => {
      const principal = { principalType: String(assignment.principal_type) as PrincipalType, principalId: String(assignment.principal_id) };
      const dimensions = [...this.principalImpact(principal).dimensions];
      const grouped = new Map<string, { scopeKey: string; providerKey: string; values: Set<string> }>();
      for (const row of scopeRows.filter((candidate) => String(candidate.assignment_id) === String(assignment.id) && candidate.status === 'active')) {
        const key = `${row.scope_key}\u0000${row.provider_key}`;
        const group = grouped.get(key) ?? { scopeKey: String(row.scope_key), providerKey: String(row.provider_key), values: new Set<string>() };
        group.values.add(String(row.scope_value)); grouped.set(key, group);
      }
      for (const group of grouped.values()) {
        if (group.values.size > AUTHORIZATION_RESOLVER_LIMITS.valuesPerDimension) throw new AuthorizationMutationError('fanout_limit');
        dimensions.push({ scopeKey: group.scopeKey, providerKey: group.providerKey, values: [...group.values].sort() });
      }
      return { dimensions: dimensions.sort(this.dimensionSort) };
    });
    const deduplicated = [...new Map(impacts.map((impact) => [JSON.stringify(impact), impact])).values()];
    if (deduplicated.length > AUTHORIZATION_RESOLVER_LIMITS.contributions) throw new AuthorizationMutationError('fanout_limit');
    return deduplicated;
  }

  private principalImpact(principal: PrincipalRef): ScopeContributionPlan {
    return { dimensions: [
      { scopeKey: 'principal_id', providerKey: 'authz.principal.ids', values: [principal.principalId] },
      { scopeKey: 'principal_type', providerKey: 'authz.principal.types', values: [principal.principalType] },
    ] };
  }

  private isEffectiveSuperProjection(assignment: Raw, principal: Raw, cutoff: Date): boolean {
    return principal.authorization_status === 'active'
      && Boolean(assignment.is_super_administrator)
      && assignment.assignment_kind === 'primary'
      && assignment.role_status === 'active'
      && new Date(assignment.role_valid_from as string | Date) <= cutoff
      && (assignment.role_expires_at === null || new Date(assignment.role_expires_at as string | Date) > cutoff)
      && new Date(assignment.valid_from as string | Date) <= cutoff
      && (assignment.expires_at === null || new Date(assignment.expires_at as string | Date) > cutoff)
      && assignment.job_title_id !== null
      && String(assignment.job_title_id) === String(principal.primary_job_title_id)
      && assignment.job_status === 'active'
      && String(assignment.job_primary_role_id) === String(assignment.role_id);
  }

  private async assertAuthority(
    runner: QueryRunner,
    command: MutationBase,
    operation: AuthorizationMutationOperation,
    subject: PrincipalRef | undefined,
    targetKey: string,
    cutoff: Date,
    impact: readonly ScopeContributionPlan[],
    broadens: boolean,
  ): Promise<void> {
    if (broadens && impact.length === 0) throw new AuthorizationMutationError('scope_escalation');
    const decision = await this.authority.recompute(runner, { operation, actor: command.actor, subject, targetKey, coherentCutoff: cutoff });
    if (!decision.allowed) throw new AuthorizationMutationError('not_authorized');
    if (!scopePlanIsSubset(impact, decision.actorScopePlan)) throw new AuthorizationMutationError('scope_escalation');
  }

  private async assertAnotherSuperAdministrator(runner: QueryRunner, excluded: PrincipalRef, occurredAt: Date): Promise<void> {
    const rows = await runner.query(`SELECT a.id, a.principal_type, a.principal_id FROM authz_principal_role_assignments a
      JOIN authz_roles r ON r.id = a.role_id
      JOIN authz_principals p ON p.principal_type = a.principal_type AND p.principal_id = a.principal_id
      JOIN authz_job_titles jt ON jt.id = a.job_title_id AND jt.principal_type = a.principal_type
      WHERE r.is_super_administrator = 1 AND r.status = 'active' AND p.authorization_status = 'active'
      AND r.valid_from <= ? AND (r.expires_at IS NULL OR r.expires_at > ?)
      AND a.revoked_at IS NULL AND a.valid_from <= ? AND (a.expires_at IS NULL OR a.expires_at > ?)
      AND a.assignment_kind = 'primary' AND a.job_title_id = p.primary_job_title_id
      AND jt.status = 'active' AND jt.primary_role_id = r.id
      ORDER BY a.principal_type, a.principal_id, a.id FOR UPDATE`, [occurredAt, occurredAt, occurredAt, occurredAt]) as Raw[];
    const remaining = rows.filter((row) => row.principal_type !== excluded.principalType || String(row.principal_id) !== excluded.principalId);
    if (remaining.length === 0) throw new AuthorizationMutationError('last_super_administrator');
  }

  private async bumpPrincipal(runner: QueryRunner, principal: PrincipalRef, occurredAt: Date): Promise<void> {
    await runner.query(`UPDATE authz_principals SET authorization_version = authorization_version + 1,
      row_version = row_version + 1, updated_at = ? WHERE principal_type = ? AND principal_id = ?`,
    [occurredAt, principal.principalType, principal.principalId]);
  }

  private async bumpGlobal(runner: QueryRunner, occurredAt: Date): Promise<void> {
    await runner.query('UPDATE authz_system_state SET global_version = global_version + 1, row_version = row_version + 1, updated_at = ? WHERE singleton_id = 1', [occurredAt]);
  }

  private expectVersion(actual: unknown, expected: string): void {
    if (String(actual) !== expected) throw new AuthorizationMutationError('version_conflict');
  }

  private validId(value: string): boolean {
    if (!canonicalId.test(value)) return false;
    try { return BigInt(value) <= MAX_UINT64; } catch { return false; }
  }

  private samePrincipal(left: PrincipalRef, right: PrincipalRef): boolean {
    return left.principalType === right.principalType && left.principalId === right.principalId;
  }

  private numericSort(left: string, right: string): number { return BigInt(left) < BigInt(right) ? -1 : BigInt(left) > BigInt(right) ? 1 : 0; }

  private dimensionSort(left: ScopeDimensionPlan, right: ScopeDimensionPlan): number {
    return left.scopeKey.localeCompare(right.scopeKey) || left.providerKey.localeCompare(right.providerKey);
  }

  private sortedPrincipals(principals: readonly PrincipalRef[]): PrincipalRef[] {
    return [...principals].sort((left, right) => left.principalType.localeCompare(right.principalType) || this.numericSort(left.principalId, right.principalId));
  }

  private distinctPrincipals(rows: readonly Raw[]): PrincipalRef[] {
    const unique = new Map<string, PrincipalRef>();
    for (const row of rows) {
      const principal = { principalType: String(row.principal_type) as PrincipalType, principalId: String(row.principal_id) };
      unique.set(`${principal.principalType}:${principal.principalId}`, principal);
    }
    return this.sortedPrincipals([...unique.values()]);
  }

  private async evict(principals: readonly PrincipalRef[]): Promise<void> {
    await Promise.all(this.sortedPrincipals(principals).map((principal) =>
      this.cache.evictPrincipal(principal.principalType, principal.principalId).catch(() => undefined)));
  }
}
