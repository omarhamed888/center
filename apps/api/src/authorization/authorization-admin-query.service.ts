import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { PrincipalType } from './domain/authorization.types';
import {
  AuthorizationActionEntity,
  AuthorizationAuditEventEntity,
  AuthorizationJobTitleEntity,
  AuthorizationPrincipalEntity,
  AuthorizationPrincipalExceptionEntity,
  AuthorizationPrincipalRoleAssignmentEntity,
  AuthorizationResourceActionEntity,
  AuthorizationResourceEntity,
  AuthorizationRoleDecisionEntity,
  AuthorizationRoleEntity,
  AuthorizationSystemStateEntity,
} from './persistence/authorization.entities';

const DEFAULT_LIMIT = 50;
// Phase 7 runtime seeds grant admin.super 100+ cell decisions; keep room for more CRUD slices.
const MAX_LIMIT = 200;
const canonicalId = /^[1-9][0-9]*$/;

@Injectable()
export class AuthorizationAdminQueryService {
  constructor(
    @InjectRepository(AuthorizationSystemStateEntity) private readonly systemState: Repository<AuthorizationSystemStateEntity>,
    @InjectRepository(AuthorizationResourceEntity) private readonly resources: Repository<AuthorizationResourceEntity>,
    @InjectRepository(AuthorizationActionEntity) private readonly actions: Repository<AuthorizationActionEntity>,
    @InjectRepository(AuthorizationResourceActionEntity) private readonly cells: Repository<AuthorizationResourceActionEntity>,
    @InjectRepository(AuthorizationJobTitleEntity) private readonly jobTitles: Repository<AuthorizationJobTitleEntity>,
    @InjectRepository(AuthorizationRoleEntity) private readonly roles: Repository<AuthorizationRoleEntity>,
    @InjectRepository(AuthorizationRoleDecisionEntity) private readonly roleDecisions: Repository<AuthorizationRoleDecisionEntity>,
    @InjectRepository(AuthorizationPrincipalEntity) private readonly principals: Repository<AuthorizationPrincipalEntity>,
    @InjectRepository(AuthorizationPrincipalRoleAssignmentEntity) private readonly assignments: Repository<AuthorizationPrincipalRoleAssignmentEntity>,
    @InjectRepository(AuthorizationPrincipalExceptionEntity) private readonly exceptions: Repository<AuthorizationPrincipalExceptionEntity>,
    @InjectRepository(AuthorizationAuditEventEntity) private readonly audits: Repository<AuthorizationAuditEventEntity>,
  ) {}

  async getSystemState() {
    try {
      const row = await this.systemState.findOneBy({ singletonId: 1 });
      if (!row) throw new ServiceUnavailableException('Authorization service unavailable.');
      return {
        enforcementMode: row.enforcementMode,
        globalVersion: String(row.globalVersion),
        catalogVersion: String(row.catalogVersion),
        updatedAt: row.updatedAt.toISOString(),
      };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }

  async listResources(limit?: number, afterId?: string) {
    return this.page(this.resources, this.boundLimit(limit), afterId, (row) => ({
      id: String(row.id),
      resourceKey: row.resourceKey,
      parentResourceId: row.parentResourceId === null ? null : String(row.parentResourceId),
      displayName: row.displayName,
      status: row.status,
      sortOrder: row.sortOrder,
      rowVersion: String(row.rowVersion),
    }));
  }

  async listActions(limit?: number, afterId?: string) {
    return this.page(this.actions, this.boundLimit(limit), afterId, (row) => ({
      id: String(row.id),
      actionKey: row.actionKey,
      displayName: row.displayName,
      status: row.status,
      sortOrder: row.sortOrder,
      rowVersion: String(row.rowVersion),
    }));
  }

  async listCells(limit?: number, afterId?: string) {
    return this.page(this.cells, this.boundLimit(limit), afterId, (row) => ({
      id: String(row.id),
      resourceId: String(row.resourceId),
      actionId: String(row.actionId),
      permissionKey: row.permissionKey,
      status: row.status,
      rowVersion: String(row.rowVersion),
    }));
  }

  async listJobTitles(limit?: number, afterId?: string) {
    return this.page(this.jobTitles, this.boundLimit(limit), afterId, (row) => this.mapJobTitle(row));
  }

  async getJobTitle(id: string) {
    this.assertCanonicalId(id);
    try {
      const row = await this.jobTitles.findOneBy({ id });
      if (!row) throw new NotFoundException('Not found.');
      return this.mapJobTitle(row);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }

  async listRoles(limit?: number, afterId?: string) {
    return this.page(this.roles, this.boundLimit(limit), afterId, (row) => this.mapRole(row));
  }

  async getRole(id: string) {
    this.assertCanonicalId(id);
    try {
      const row = await this.roles.findOneBy({ id });
      if (!row) throw new NotFoundException('Not found.');
      const decisions = await this.roleDecisions.find({
        where: { roleId: id },
        order: { resourceActionId: 'ASC' },
        take: MAX_LIMIT + 1,
      });
      if (decisions.length > MAX_LIMIT) throw new ServiceUnavailableException('Authorization service unavailable.');
      return {
        ...this.mapRole(row),
        decisions: decisions.map((decision) => ({
          resourceActionId: String(decision.resourceActionId),
          effect: decision.effect,
          rowVersion: String(decision.rowVersion),
        })),
      };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }

  async listPrincipals(limit?: number, afterId?: string, principalType?: PrincipalType) {
    const take = this.boundLimit(limit);
    try {
      const query = this.principals.createQueryBuilder('principal')
        .orderBy('principal.principal_type', 'ASC')
        .addOrderBy('principal.principal_id', 'ASC')
        .take(take + 1);
      if (principalType) query.andWhere('principal.principal_type = :principalType', { principalType });
      if (afterId) {
        const match = /^(admin|teacher|student):([1-9][0-9]*)$/.exec(afterId);
        if (!match) throw new NotFoundException('Not found.');
        query.andWhere('(principal.principal_type > :cursorType OR (principal.principal_type = :cursorType AND principal.principal_id > :cursorId))', {
          cursorType: match[1],
          cursorId: match[2],
        });
      }
      const rows = await query.getMany();
      const page = rows.slice(0, take);
      const last = page[page.length - 1];
      return {
        items: page.map((row) => this.mapPrincipal(row)),
        nextAfterId: rows.length > take && last ? `${last.principalType}:${last.principalId}` : null,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }

  async getPrincipal(principalType: PrincipalType, principalId: string) {
    this.assertCanonicalId(principalId);
    try {
      const row = await this.principals.findOneBy({ principalType, principalId });
      if (!row) throw new NotFoundException('Not found.');
      const [assignmentRows, exceptionRows] = await Promise.all([
        this.assignments.find({
          where: { principalType, principalId },
          order: { id: 'ASC' },
          take: MAX_LIMIT + 1,
        }),
        this.exceptions.find({
          where: { principalType, principalId },
          order: { id: 'ASC' },
          take: MAX_LIMIT + 1,
        }),
      ]);
      if (assignmentRows.length > MAX_LIMIT || exceptionRows.length > MAX_LIMIT) {
        throw new ServiceUnavailableException('Authorization service unavailable.');
      }
      return {
        ...this.mapPrincipal(row),
        assignments: assignmentRows.map((assignment) => ({
          id: String(assignment.id),
          roleId: String(assignment.roleId),
          assignmentKind: assignment.assignmentKind,
          jobTitleId: assignment.jobTitleId === null ? null : String(assignment.jobTitleId),
          validFrom: assignment.validFrom.toISOString(),
          expiresAt: assignment.expiresAt === null ? null : assignment.expiresAt.toISOString(),
          revokedAt: assignment.revokedAt === null ? null : assignment.revokedAt.toISOString(),
          rowVersion: String(assignment.rowVersion),
        })),
        exceptions: exceptionRows.map((exception) => ({
          id: String(exception.id),
          resourceActionId: String(exception.resourceActionId),
          effect: exception.effect,
          validFrom: exception.validFrom.toISOString(),
          expiresAt: exception.expiresAt === null ? null : exception.expiresAt.toISOString(),
          revokedAt: exception.revokedAt === null ? null : exception.revokedAt.toISOString(),
          rowVersion: String(exception.rowVersion),
        })),
      };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }

  async listAuditEvents(limit?: number, afterId?: string) {
    return this.page(this.audits, this.boundLimit(limit), afterId, (row) => ({
      id: String(row.id),
      occurredAt: row.occurredAt.toISOString(),
      category: row.category,
      eventType: row.eventType,
      outcome: row.outcome,
      actorPrincipalType: row.actorPrincipalType,
      actorPrincipalId: row.actorPrincipalId === null ? null : String(row.actorPrincipalId),
      subjectPrincipalType: row.subjectPrincipalType,
      subjectPrincipalId: row.subjectPrincipalId === null ? null : String(row.subjectPrincipalId),
      targetType: row.targetType,
      targetKey: row.targetKey,
      reasonCode: row.reasonCode,
      requestId: row.requestId,
      beforeState: row.beforeState,
      afterState: row.afterState,
      metadata: row.metadata,
      schemaVersion: row.schemaVersion,
    }));
  }

  private mapJobTitle(row: AuthorizationJobTitleEntity) {
    return {
      id: String(row.id),
      jobTitleKey: row.jobTitleKey,
      principalType: row.principalType,
      displayName: row.displayName,
      primaryRoleId: String(row.primaryRoleId),
      status: row.status,
      isProtected: Boolean(row.isProtected),
      rowVersion: String(row.rowVersion),
    };
  }

  private mapRole(row: AuthorizationRoleEntity) {
    return {
      id: String(row.id),
      roleKey: row.roleKey,
      principalType: row.principalType,
      displayName: row.displayName,
      roleKind: row.roleKind,
      status: row.status,
      validFrom: row.validFrom.toISOString(),
      expiresAt: row.expiresAt === null ? null : row.expiresAt.toISOString(),
      isSuperAdministrator: Boolean(row.isSuperAdministrator),
      isProtected: Boolean(row.isProtected),
      rowVersion: String(row.rowVersion),
    };
  }

  private mapPrincipal(row: AuthorizationPrincipalEntity) {
    return {
      principalType: row.principalType,
      principalId: String(row.principalId),
      primaryJobTitleId: row.primaryJobTitleId === null ? null : String(row.primaryJobTitleId),
      authorizationStatus: row.authorizationStatus,
      isProtected: Boolean(row.isProtected),
      authorizationVersion: String(row.authorizationVersion),
      rowVersion: String(row.rowVersion),
    };
  }

  private boundLimit(limit?: number): number {
    return limit === undefined ? DEFAULT_LIMIT : Math.min(MAX_LIMIT, Math.max(1, limit));
  }

  private assertCanonicalId(id: string): void {
    if (!canonicalId.test(id)) throw new NotFoundException('Not found.');
  }

  private async page<T extends { id: string }, M>(
    repository: Repository<T>,
    limit: number,
    afterId: string | undefined,
    map: (row: T) => M,
  ): Promise<{ items: M[]; nextAfterId: string | null }> {
    try {
      const query = repository.createQueryBuilder('row').orderBy('row.id', 'ASC').take(limit + 1);
      if (afterId) {
        this.assertCanonicalId(afterId);
        query.andWhere('row.id > :afterId', { afterId });
      }
      const rows = await query.getMany();
      const page = rows.slice(0, limit);
      return {
        items: page.map(map),
        nextAfterId: rows.length > limit ? String((page[page.length - 1] as { id: string }).id) : null,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }
}
