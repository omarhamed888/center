import { Column, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';

const principalTypes = ['admin', 'teacher', 'student'] as const;
const statuses = ['active', 'inactive'] as const;

@Entity({ name: 'authz_system_state' })
export class AuthorizationSystemStateEntity {
  @PrimaryColumn({ name: 'singleton_id', type: 'tinyint', unsigned: true }) singletonId!: number;
  @Column({ name: 'enforcement_mode', type: 'enum', enum: ['uninitialized', 'shadow', 'enforcing'] }) enforcementMode!: string;
  @Column({ name: 'global_version', type: 'bigint', unsigned: true }) globalVersion!: string;
  @Column({ name: 'catalog_version', type: 'bigint', unsigned: true }) catalogVersion!: string;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Entity({ name: 'authz_resources' })
export class AuthorizationResourceEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'resource_key', type: 'varchar', length: 128, charset: 'ascii', collation: 'ascii_bin' }) resourceKey!: string;
  @Column({ name: 'parent_resource_id', type: 'bigint', unsigned: true, nullable: true }) parentResourceId!: string | null;
  @Column({ name: 'display_name', type: 'varchar', length: 255 }) displayName!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ type: 'enum', enum: statuses }) status!: string;
  @Column({ name: 'sort_order', type: 'int' }) sortOrder!: number;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Entity({ name: 'authz_resource_closure' })
export class AuthorizationResourceClosureEntity {
  @PrimaryColumn({ name: 'ancestor_resource_id', type: 'bigint', unsigned: true }) ancestorResourceId!: string;
  @PrimaryColumn({ name: 'descendant_resource_id', type: 'bigint', unsigned: true }) descendantResourceId!: string;
  @Column({ type: 'smallint', unsigned: true }) depth!: number;
}

@Entity({ name: 'authz_actions' })
export class AuthorizationActionEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'action_key', type: 'varchar', length: 96, charset: 'ascii', collation: 'ascii_bin' }) actionKey!: string;
  @Column({ name: 'display_name', type: 'varchar', length: 255 }) displayName!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ type: 'enum', enum: statuses }) status!: string;
  @Column({ name: 'sort_order', type: 'int' }) sortOrder!: number;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Entity({ name: 'authz_resource_actions' })
export class AuthorizationResourceActionEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'resource_id', type: 'bigint', unsigned: true }) resourceId!: string;
  @Column({ name: 'action_id', type: 'bigint', unsigned: true }) actionId!: string;
  @Column({ name: 'permission_key', type: 'varchar', length: 225, charset: 'ascii', collation: 'ascii_bin' }) permissionKey!: string;
  @Column({ type: 'enum', enum: statuses }) status!: string;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Entity({ name: 'authz_scope_definitions' })
export class AuthorizationScopeDefinitionEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'scope_key', type: 'varchar', length: 96, charset: 'ascii', collation: 'ascii_bin' }) scopeKey!: string;
  @Column({ name: 'provider_key', type: 'varchar', length: 128, charset: 'ascii', collation: 'ascii_bin' }) providerKey!: string;
  @Column({ name: 'value_kind', type: 'enum', enum: ['uint64', 'uuid', 'ascii_key'] }) valueKind!: string;
  @Column({ type: 'enum', enum: statuses }) status!: string;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Entity({ name: 'authz_resource_action_scopes' })
export class AuthorizationResourceActionScopeEntity {
  @PrimaryColumn({ name: 'resource_action_id', type: 'bigint', unsigned: true }) resourceActionId!: string;
  @PrimaryColumn({ name: 'scope_definition_id', type: 'bigint', unsigned: true }) scopeDefinitionId!: string;
}

@Entity({ name: 'authz_roles' })
export class AuthorizationRoleEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'role_key', type: 'varchar', length: 128, charset: 'ascii', collation: 'ascii_bin' }) roleKey!: string;
  @Column({ name: 'principal_type', type: 'enum', enum: principalTypes }) principalType!: string;
  @Column({ name: 'display_name', type: 'varchar', length: 255 }) displayName!: string;
  @Column({ name: 'role_kind', type: 'enum', enum: ['job_title_primary', 'additional'] }) roleKind!: string;
  @Column({ type: 'enum', enum: statuses }) status!: string;
  @Column({ name: 'valid_from', type: 'datetime', precision: 3 }) validFrom!: Date;
  @Column({ name: 'expires_at', type: 'datetime', precision: 3, nullable: true }) expiresAt!: Date | null;
  @Column({ name: 'is_super_administrator', type: 'tinyint', width: 1 }) isSuperAdministrator!: boolean;
  @Column({ name: 'is_protected', type: 'tinyint', width: 1 }) isProtected!: boolean;
  @Column({ name: 'super_slot', type: 'tinyint', nullable: true, insert: false, update: false }) superSlot!: number | null;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Entity({ name: 'authz_job_titles' })
export class AuthorizationJobTitleEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'job_title_key', type: 'varchar', length: 128, charset: 'ascii', collation: 'ascii_bin' }) jobTitleKey!: string;
  @Column({ name: 'principal_type', type: 'enum', enum: principalTypes }) principalType!: string;
  @Column({ name: 'display_name', type: 'varchar', length: 255 }) displayName!: string;
  @Column({ name: 'primary_role_id', type: 'bigint', unsigned: true }) primaryRoleId!: string;
  @Column({ type: 'enum', enum: statuses }) status!: string;
  @Column({ name: 'is_protected', type: 'tinyint', width: 1 }) isProtected!: boolean;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Entity({ name: 'authz_principals' })
export class AuthorizationPrincipalEntity {
  @PrimaryColumn({ name: 'principal_type', type: 'enum', enum: principalTypes }) principalType!: string;
  @PrimaryColumn({ name: 'principal_id', type: 'bigint', unsigned: true }) principalId!: string;
  @Column({ name: 'primary_job_title_id', type: 'bigint', unsigned: true, nullable: true }) primaryJobTitleId!: string | null;
  @Column({ name: 'authorization_status', type: 'enum', enum: ['active', 'suspended'] }) authorizationStatus!: string;
  @Column({ name: 'is_protected', type: 'tinyint', width: 1 }) isProtected!: boolean;
  @Column({ name: 'authorization_version', type: 'bigint', unsigned: true }) authorizationVersion!: string;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Index('authz_assignments_owner_index', ['principalType', 'principalId'])
@Entity({ name: 'authz_principal_role_assignments' })
export class AuthorizationPrincipalRoleAssignmentEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'principal_type', type: 'enum', enum: principalTypes }) principalType!: string;
  @Column({ name: 'principal_id', type: 'bigint', unsigned: true }) principalId!: string;
  @Column({ name: 'role_id', type: 'bigint', unsigned: true }) roleId!: string;
  @Column({ name: 'assignment_kind', type: 'enum', enum: ['primary', 'additional'] }) assignmentKind!: string;
  @Column({ name: 'job_title_id', type: 'bigint', unsigned: true, nullable: true }) jobTitleId!: string | null;
  @Column({ name: 'valid_from', type: 'datetime', precision: 3 }) validFrom!: Date;
  @Column({ name: 'expires_at', type: 'datetime', precision: 3, nullable: true }) expiresAt!: Date | null;
  @Column({ name: 'revoked_at', type: 'datetime', precision: 3, nullable: true }) revokedAt!: Date | null;
  @Column({ name: 'revoke_reason', type: 'varchar', length: 128, charset: 'ascii', collation: 'ascii_bin', nullable: true }) revokeReason!: string | null;
  @Column({ name: 'open_role_slot', type: 'bigint', unsigned: true, nullable: true, insert: false, update: false }) openRoleSlot!: string | null;
  @Column({ name: 'open_primary_slot', type: 'tinyint', nullable: true, insert: false, update: false }) openPrimarySlot!: number | null;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
}

@Entity({ name: 'authz_role_decisions' })
export class AuthorizationRoleDecisionEntity {
  @PrimaryColumn({ name: 'role_id', type: 'bigint', unsigned: true }) roleId!: string;
  @PrimaryColumn({ name: 'resource_action_id', type: 'bigint', unsigned: true }) resourceActionId!: string;
  @Column({ type: 'enum', enum: ['allow', 'deny'] }) effect!: string;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Index('authz_exceptions_owner_index', ['principalType', 'principalId'])
@Entity({ name: 'authz_principal_exceptions' })
export class AuthorizationPrincipalExceptionEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'principal_type', type: 'enum', enum: principalTypes }) principalType!: string;
  @Column({ name: 'principal_id', type: 'bigint', unsigned: true }) principalId!: string;
  @Column({ name: 'resource_action_id', type: 'bigint', unsigned: true }) resourceActionId!: string;
  @Column({ type: 'enum', enum: ['allow', 'deny'] }) effect!: string;
  @Column({ name: 'valid_from', type: 'datetime', precision: 3 }) validFrom!: Date;
  @Column({ name: 'expires_at', type: 'datetime', precision: 3, nullable: true }) expiresAt!: Date | null;
  @Column({ name: 'revoked_at', type: 'datetime', precision: 3, nullable: true }) revokedAt!: Date | null;
  @Column({ name: 'revoke_reason', type: 'varchar', length: 128, charset: 'ascii', collation: 'ascii_bin', nullable: true }) revokeReason!: string | null;
  @Column({ name: 'active_cell_slot', type: 'bigint', unsigned: true, nullable: true, insert: false, update: false }) activeCellSlot!: string | null;
  @Column({ name: 'row_version', type: 'bigint', unsigned: true }) rowVersion!: string;
  @Column({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt!: Date;
}

@Entity({ name: 'authz_assignment_scope_values' })
export class AuthorizationAssignmentScopeValueEntity {
  @PrimaryColumn({ name: 'assignment_id', type: 'bigint', unsigned: true }) assignmentId!: string;
  @PrimaryColumn({ name: 'scope_definition_id', type: 'bigint', unsigned: true }) scopeDefinitionId!: string;
  @PrimaryColumn({ name: 'scope_value', type: 'varchar', length: 255, collation: 'utf8mb4_bin' }) scopeValue!: string;
}

@Entity({ name: 'authz_exception_scope_values' })
export class AuthorizationExceptionScopeValueEntity {
  @PrimaryColumn({ name: 'exception_id', type: 'bigint', unsigned: true }) exceptionId!: string;
  @PrimaryColumn({ name: 'scope_definition_id', type: 'bigint', unsigned: true }) scopeDefinitionId!: string;
  @PrimaryColumn({ name: 'scope_value', type: 'varchar', length: 255, collation: 'utf8mb4_bin' }) scopeValue!: string;
}

@Entity({ name: 'authz_legacy_role_maps' })
export class AuthorizationLegacyRoleMapEntity {
  @PrimaryColumn({ name: 'legacy_guard_name', type: 'varchar', length: 64, charset: 'ascii', collation: 'ascii_bin' }) legacyGuardName!: string;
  @PrimaryColumn({ name: 'legacy_role_id', type: 'bigint', unsigned: true }) legacyRoleId!: string;
  @Column({ name: 'legacy_role_name', type: 'varchar', length: 255, collation: 'utf8mb4_bin' }) legacyRoleName!: string;
  @Column({ name: 'new_role_id', type: 'bigint', unsigned: true }) newRoleId!: string;
  @Column({ name: 'source_fingerprint', type: 'binary', length: 32 }) sourceFingerprint!: Buffer;
  @Column({ name: 'manifest_version', type: 'varchar', length: 64, charset: 'ascii', collation: 'ascii_bin' }) manifestVersion!: string;
  @Column({ name: 'mapped_at', type: 'datetime', precision: 3 }) mappedAt!: Date;
}

@Entity({ name: 'authz_legacy_permission_maps' })
export class AuthorizationLegacyPermissionMapEntity {
  @PrimaryColumn({ name: 'legacy_guard_name', type: 'varchar', length: 64, charset: 'ascii', collation: 'ascii_bin' }) legacyGuardName!: string;
  @PrimaryColumn({ name: 'legacy_permission_id', type: 'bigint', unsigned: true }) legacyPermissionId!: string;
  @Column({ name: 'legacy_permission_name', type: 'varchar', length: 255, collation: 'utf8mb4_bin' }) legacyPermissionName!: string;
  @Column({ name: 'resource_action_id', type: 'bigint', unsigned: true }) resourceActionId!: string;
  @Column({ name: 'source_fingerprint', type: 'binary', length: 32 }) sourceFingerprint!: Buffer;
  @Column({ name: 'manifest_version', type: 'varchar', length: 64, charset: 'ascii', collation: 'ascii_bin' }) manifestVersion!: string;
  @Column({ name: 'mapped_at', type: 'datetime', precision: 3 }) mappedAt!: Date;
}

@Entity({ name: 'authz_audit_events' })
export class AuthorizationAuditEventEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'transaction_id', type: 'binary', length: 16 }) transactionId!: Buffer;
  @Column({ name: 'occurred_at', type: 'datetime', precision: 3 }) occurredAt!: Date;
  @Column({ type: 'varchar', length: 64, charset: 'ascii', collation: 'ascii_bin' }) category!: string;
  @Column({ name: 'event_type', type: 'varchar', length: 96, charset: 'ascii', collation: 'ascii_bin' }) eventType!: string;
  @Column({ type: 'enum', enum: ['succeeded', 'rejected', 'conflict'] }) outcome!: string;
  @Column({ name: 'actor_principal_type', type: 'enum', enum: principalTypes, nullable: true }) actorPrincipalType!: string | null;
  @Column({ name: 'actor_principal_id', type: 'bigint', unsigned: true, nullable: true }) actorPrincipalId!: string | null;
  @Column({ name: 'subject_principal_type', type: 'enum', enum: principalTypes, nullable: true }) subjectPrincipalType!: string | null;
  @Column({ name: 'subject_principal_id', type: 'bigint', unsigned: true, nullable: true }) subjectPrincipalId!: string | null;
  @Column({ name: 'target_type', type: 'varchar', length: 64, charset: 'ascii', collation: 'ascii_bin' }) targetType!: string;
  @Column({ name: 'target_key', type: 'varchar', length: 255, collation: 'utf8mb4_bin' }) targetKey!: string;
  @Column({ name: 'reason_code', type: 'varchar', length: 96, charset: 'ascii', collation: 'ascii_bin', nullable: true }) reasonCode!: string | null;
  @Column({ name: 'request_id', type: 'varchar', length: 128, charset: 'ascii', collation: 'ascii_bin', nullable: true }) requestId!: string | null;
  @Column({ name: 'before_state', type: 'json', nullable: true }) beforeState!: unknown;
  @Column({ name: 'after_state', type: 'json', nullable: true }) afterState!: unknown;
  @Column({ type: 'json', nullable: true }) metadata!: unknown;
  @Column({ name: 'schema_version', type: 'smallint', unsigned: true }) schemaVersion!: number;
}

export const authorizationEntities = [
  AuthorizationSystemStateEntity, AuthorizationResourceEntity, AuthorizationResourceClosureEntity,
  AuthorizationActionEntity, AuthorizationResourceActionEntity, AuthorizationScopeDefinitionEntity,
  AuthorizationResourceActionScopeEntity, AuthorizationRoleEntity, AuthorizationJobTitleEntity,
  AuthorizationPrincipalEntity, AuthorizationPrincipalRoleAssignmentEntity, AuthorizationRoleDecisionEntity,
  AuthorizationPrincipalExceptionEntity, AuthorizationAssignmentScopeValueEntity, AuthorizationExceptionScopeValueEntity,
  AuthorizationLegacyRoleMapEntity, AuthorizationLegacyPermissionMapEntity, AuthorizationAuditEventEntity,
] as const;
