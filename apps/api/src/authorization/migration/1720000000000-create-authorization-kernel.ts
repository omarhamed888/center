import { MigrationInterface, QueryRunner } from 'typeorm';

export const authorizationTableNames = [
  'authz_system_state',
  'authz_resources',
  'authz_resource_closure',
  'authz_actions',
  'authz_resource_actions',
  'authz_scope_definitions',
  'authz_resource_action_scopes',
  'authz_roles',
  'authz_job_titles',
  'authz_principals',
  'authz_principal_role_assignments',
  'authz_role_decisions',
  'authz_principal_exceptions',
  'authz_assignment_scope_values',
  'authz_exception_scope_values',
  'authz_legacy_role_maps',
  'authz_legacy_permission_maps',
  'authz_audit_events',
] as const;

export class CreateAuthorizationKernel1720000000000 implements MigrationInterface {
  name = 'CreateAuthorizationKernel1720000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE authz_system_state (
      singleton_id tinyint unsigned NOT NULL,
      enforcement_mode enum('uninitialized','shadow','enforcing') NOT NULL DEFAULT 'uninitialized',
      global_version bigint unsigned NOT NULL DEFAULT '1',
      catalog_version bigint unsigned NOT NULL DEFAULT '1',
      row_version bigint unsigned NOT NULL DEFAULT '1',
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (singleton_id),
      CONSTRAINT authz_state_singleton_check CHECK (singleton_id = 1)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    await queryRunner.query("INSERT INTO authz_system_state (singleton_id,enforcement_mode,global_version,catalog_version,row_version,updated_at) VALUES (1,'uninitialized',1,1,1,UTC_TIMESTAMP(3))");

    await queryRunner.query(`CREATE TABLE authz_resources (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      resource_key varchar(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      parent_resource_id bigint unsigned NULL,
      display_name varchar(255) NOT NULL,
      description text NULL,
      status enum('active','inactive') NOT NULL DEFAULT 'active',
      sort_order int NOT NULL DEFAULT '0',
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY authz_resources_key_unique (resource_key),
      KEY authz_resources_parent_index (parent_resource_id),
      CONSTRAINT authz_resources_parent_fk FOREIGN KEY (parent_resource_id) REFERENCES authz_resources (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_resources_key_check CHECK (REGEXP_LIKE(resource_key, '^[a-z][a-z0-9_.-]{0,127}$', 'c'))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_resource_closure (
      ancestor_resource_id bigint unsigned NOT NULL,
      descendant_resource_id bigint unsigned NOT NULL,
      depth smallint unsigned NOT NULL,
      PRIMARY KEY (ancestor_resource_id, descendant_resource_id),
      UNIQUE KEY authz_closure_descendant_depth_unique (descendant_resource_id, depth),
      CONSTRAINT authz_closure_ancestor_fk FOREIGN KEY (ancestor_resource_id) REFERENCES authz_resources (id) ON DELETE CASCADE ON UPDATE RESTRICT,
      CONSTRAINT authz_closure_descendant_fk FOREIGN KEY (descendant_resource_id) REFERENCES authz_resources (id) ON DELETE CASCADE ON UPDATE RESTRICT,
      CONSTRAINT authz_closure_reflexive_check CHECK ((depth = 0 AND ancestor_resource_id = descendant_resource_id) OR (depth > 0 AND ancestor_resource_id <> descendant_resource_id))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_actions (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      action_key varchar(96) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      display_name varchar(255) NOT NULL,
      description text NULL,
      status enum('active','inactive') NOT NULL DEFAULT 'active',
      sort_order int NOT NULL DEFAULT '0',
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY authz_actions_key_unique (action_key),
      CONSTRAINT authz_actions_key_check CHECK (REGEXP_LIKE(action_key, '^[a-z][a-z0-9_.-]{0,95}$', 'c'))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_resource_actions (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      resource_id bigint unsigned NOT NULL,
      action_id bigint unsigned NOT NULL,
      permission_key varchar(225) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      status enum('active','inactive') NOT NULL DEFAULT 'active',
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY authz_resource_actions_permission_unique (permission_key),
      UNIQUE KEY authz_resource_actions_pair_unique (resource_id, action_id),
      CONSTRAINT authz_resource_actions_resource_fk FOREIGN KEY (resource_id) REFERENCES authz_resources (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_resource_actions_action_fk FOREIGN KEY (action_id) REFERENCES authz_actions (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_resource_actions_key_check CHECK (REGEXP_LIKE(permission_key, '^[a-z][a-z0-9_.-]{0,127}:[a-z][a-z0-9_.-]{0,95}$', 'c'))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_scope_definitions (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      scope_key varchar(96) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      provider_key varchar(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      value_kind enum('uint64','uuid','ascii_key') NOT NULL,
      status enum('active','inactive') NOT NULL DEFAULT 'active',
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY authz_scope_definitions_key_unique (scope_key),
      UNIQUE KEY authz_scope_definitions_provider_unique (provider_key),
      CONSTRAINT authz_scope_definitions_key_check CHECK (REGEXP_LIKE(scope_key, '^[a-z][a-z0-9_.-]{0,95}$', 'c')),
      CONSTRAINT authz_scope_definitions_provider_check CHECK (REGEXP_LIKE(provider_key, '^[a-z][a-z0-9_.-]{0,127}$', 'c'))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_resource_action_scopes (
      resource_action_id bigint unsigned NOT NULL,
      scope_definition_id bigint unsigned NOT NULL,
      PRIMARY KEY (resource_action_id, scope_definition_id),
      CONSTRAINT authz_ra_scopes_cell_fk FOREIGN KEY (resource_action_id) REFERENCES authz_resource_actions (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_ra_scopes_scope_fk FOREIGN KEY (scope_definition_id) REFERENCES authz_scope_definitions (id) ON DELETE RESTRICT ON UPDATE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_roles (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      role_key varchar(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      principal_type enum('admin','teacher','student') NOT NULL,
      display_name varchar(255) NOT NULL,
      role_kind enum('job_title_primary','additional') NOT NULL,
      status enum('active','inactive') NOT NULL DEFAULT 'active',
      valid_from datetime(3) NOT NULL,
      expires_at datetime(3) NULL,
      is_super_administrator tinyint(1) NOT NULL DEFAULT '0',
      is_protected tinyint(1) NOT NULL DEFAULT '0',
      super_slot tinyint GENERATED ALWAYS AS (CASE WHEN is_super_administrator = 1 AND status = 'active' THEN 1 ELSE NULL END) STORED,
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY authz_roles_key_unique (role_key),
      UNIQUE KEY authz_roles_type_id_unique (id, principal_type),
      UNIQUE KEY authz_roles_super_slot_unique (super_slot),
      CONSTRAINT authz_roles_key_check CHECK (REGEXP_LIKE(role_key, '^[a-z][a-z0-9_.-]{0,127}$', 'c')),
      CONSTRAINT authz_roles_expiry_check CHECK (expires_at IS NULL OR expires_at > valid_from),
      CONSTRAINT authz_roles_super_check CHECK (is_super_administrator = 0 OR (principal_type = 'admin' AND role_kind = 'job_title_primary' AND status = 'active' AND is_protected = 1 AND expires_at IS NULL))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_job_titles (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      job_title_key varchar(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      principal_type enum('admin','teacher','student') NOT NULL,
      display_name varchar(255) NOT NULL,
      primary_role_id bigint unsigned NOT NULL,
      status enum('active','inactive') NOT NULL DEFAULT 'active',
      is_protected tinyint(1) NOT NULL DEFAULT '0',
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY authz_job_titles_key_unique (job_title_key),
      UNIQUE KEY authz_job_titles_primary_role_unique (primary_role_id),
      UNIQUE KEY authz_job_titles_type_id_unique (id, principal_type),
      CONSTRAINT authz_job_titles_role_fk FOREIGN KEY (primary_role_id, principal_type) REFERENCES authz_roles (id, principal_type) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_job_titles_key_check CHECK (REGEXP_LIKE(job_title_key, '^[a-z][a-z0-9_.-]{0,127}$', 'c'))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_principals (
      principal_type enum('admin','teacher','student') NOT NULL,
      principal_id bigint unsigned NOT NULL,
      primary_job_title_id bigint unsigned NULL,
      authorization_status enum('active','suspended') NOT NULL DEFAULT 'active',
      is_protected tinyint(1) NOT NULL DEFAULT '0',
      authorization_version bigint unsigned NOT NULL DEFAULT '1',
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (principal_type, principal_id),
      KEY authz_principals_job_title_index (primary_job_title_id, principal_type),
      CONSTRAINT authz_principals_job_title_fk FOREIGN KEY (primary_job_title_id, principal_type) REFERENCES authz_job_titles (id, principal_type) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_principals_protected_check CHECK (is_protected = 0 OR principal_type = 'admin')
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_principal_role_assignments (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      principal_type enum('admin','teacher','student') NOT NULL,
      principal_id bigint unsigned NOT NULL,
      role_id bigint unsigned NOT NULL,
      assignment_kind enum('primary','additional') NOT NULL,
      job_title_id bigint unsigned NULL,
      valid_from datetime(3) NOT NULL,
      expires_at datetime(3) NULL,
      revoked_at datetime(3) NULL,
      revoke_reason varchar(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
      open_role_slot bigint unsigned GENERATED ALWAYS AS (CASE WHEN revoked_at IS NULL THEN role_id ELSE NULL END) STORED,
      open_primary_slot tinyint GENERATED ALWAYS AS (CASE WHEN assignment_kind = 'primary' AND revoked_at IS NULL THEN 1 ELSE NULL END) STORED,
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY authz_assignments_open_role_unique (principal_type, principal_id, open_role_slot),
      UNIQUE KEY authz_assignments_open_primary_unique (principal_type, principal_id, open_primary_slot),
      KEY authz_assignments_role_type_index (role_id, principal_type),
      KEY authz_assignments_job_title_type_index (job_title_id, principal_type),
      CONSTRAINT authz_assignments_principal_fk FOREIGN KEY (principal_type, principal_id) REFERENCES authz_principals (principal_type, principal_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_assignments_role_fk FOREIGN KEY (role_id, principal_type) REFERENCES authz_roles (id, principal_type) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_assignments_job_title_fk FOREIGN KEY (job_title_id, principal_type) REFERENCES authz_job_titles (id, principal_type) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_assignments_kind_check CHECK ((assignment_kind = 'primary' AND job_title_id IS NOT NULL AND expires_at IS NULL) OR (assignment_kind = 'additional' AND job_title_id IS NULL)),
      CONSTRAINT authz_assignments_expiry_check CHECK (expires_at IS NULL OR expires_at > valid_from),
      CONSTRAINT authz_assignments_revoke_check CHECK ((revoked_at IS NULL AND revoke_reason IS NULL) OR (revoked_at IS NOT NULL AND revoke_reason IS NOT NULL)),
      CONSTRAINT authz_assignments_revoke_time_check CHECK (revoked_at IS NULL OR revoked_at >= created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_role_decisions (
      role_id bigint unsigned NOT NULL,
      resource_action_id bigint unsigned NOT NULL,
      effect enum('allow','deny') NOT NULL,
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (role_id, resource_action_id),
      CONSTRAINT authz_role_decisions_role_fk FOREIGN KEY (role_id) REFERENCES authz_roles (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_role_decisions_cell_fk FOREIGN KEY (resource_action_id) REFERENCES authz_resource_actions (id) ON DELETE RESTRICT ON UPDATE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_principal_exceptions (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      principal_type enum('admin','teacher','student') NOT NULL,
      principal_id bigint unsigned NOT NULL,
      resource_action_id bigint unsigned NOT NULL,
      effect enum('allow','deny') NOT NULL,
      valid_from datetime(3) NOT NULL,
      expires_at datetime(3) NULL,
      revoked_at datetime(3) NULL,
      revoke_reason varchar(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
      active_cell_slot bigint unsigned GENERATED ALWAYS AS (CASE WHEN revoked_at IS NULL THEN resource_action_id ELSE NULL END) STORED,
      row_version bigint unsigned NOT NULL DEFAULT '1',
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY authz_exceptions_active_cell_unique (principal_type, principal_id, active_cell_slot),
      KEY authz_exceptions_cell_index (resource_action_id),
      CONSTRAINT authz_exceptions_principal_fk FOREIGN KEY (principal_type, principal_id) REFERENCES authz_principals (principal_type, principal_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_exceptions_cell_fk FOREIGN KEY (resource_action_id) REFERENCES authz_resource_actions (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_exceptions_expiry_check CHECK (expires_at IS NULL OR expires_at > valid_from),
      CONSTRAINT authz_exceptions_revoke_check CHECK ((revoked_at IS NULL AND revoke_reason IS NULL) OR (revoked_at IS NOT NULL AND revoke_reason IS NOT NULL)),
      CONSTRAINT authz_exceptions_revoke_time_check CHECK (revoked_at IS NULL OR revoked_at >= valid_from)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_assignment_scope_values (
      assignment_id bigint unsigned NOT NULL,
      scope_definition_id bigint unsigned NOT NULL,
      scope_value varchar(255) COLLATE utf8mb4_bin NOT NULL,
      PRIMARY KEY (assignment_id, scope_definition_id, scope_value),
      KEY authz_assignment_scopes_lookup_index (scope_definition_id, scope_value),
      CONSTRAINT authz_assignment_scopes_owner_fk FOREIGN KEY (assignment_id) REFERENCES authz_principal_role_assignments (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_assignment_scopes_scope_fk FOREIGN KEY (scope_definition_id) REFERENCES authz_scope_definitions (id) ON DELETE RESTRICT ON UPDATE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_exception_scope_values (
      exception_id bigint unsigned NOT NULL,
      scope_definition_id bigint unsigned NOT NULL,
      scope_value varchar(255) COLLATE utf8mb4_bin NOT NULL,
      PRIMARY KEY (exception_id, scope_definition_id, scope_value),
      KEY authz_exception_scopes_lookup_index (scope_definition_id, scope_value),
      CONSTRAINT authz_exception_scopes_owner_fk FOREIGN KEY (exception_id) REFERENCES authz_principal_exceptions (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      CONSTRAINT authz_exception_scopes_scope_fk FOREIGN KEY (scope_definition_id) REFERENCES authz_scope_definitions (id) ON DELETE RESTRICT ON UPDATE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_legacy_role_maps (
      legacy_guard_name varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      legacy_role_id bigint unsigned NOT NULL,
      legacy_role_name varchar(255) COLLATE utf8mb4_bin NOT NULL,
      new_role_id bigint unsigned NOT NULL,
      source_fingerprint binary(32) NOT NULL,
      manifest_version varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      mapped_at datetime(3) NOT NULL,
      PRIMARY KEY (legacy_guard_name, legacy_role_id),
      KEY authz_legacy_role_maps_new_index (new_role_id),
      CONSTRAINT authz_legacy_role_maps_guard_check CHECK (REGEXP_LIKE(legacy_guard_name, '^[a-z][a-z0-9_.-]{0,63}$', 'c')),
      CONSTRAINT authz_legacy_role_maps_role_fk FOREIGN KEY (new_role_id) REFERENCES authz_roles (id) ON DELETE RESTRICT ON UPDATE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_legacy_permission_maps (
      legacy_guard_name varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      legacy_permission_id bigint unsigned NOT NULL,
      legacy_permission_name varchar(255) COLLATE utf8mb4_bin NOT NULL,
      resource_action_id bigint unsigned NOT NULL,
      source_fingerprint binary(32) NOT NULL,
      manifest_version varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      mapped_at datetime(3) NOT NULL,
      PRIMARY KEY (legacy_guard_name, legacy_permission_id),
      KEY authz_legacy_permission_maps_cell_index (resource_action_id),
      CONSTRAINT authz_legacy_permission_maps_guard_check CHECK (REGEXP_LIKE(legacy_guard_name, '^[a-z][a-z0-9_.-]{0,63}$', 'c')),
      CONSTRAINT authz_legacy_permission_maps_cell_fk FOREIGN KEY (resource_action_id) REFERENCES authz_resource_actions (id) ON DELETE RESTRICT ON UPDATE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TABLE authz_audit_events (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      transaction_id binary(16) NOT NULL,
      occurred_at datetime(3) NOT NULL,
      category varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      event_type varchar(96) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      outcome enum('succeeded','rejected','conflict') NOT NULL,
      actor_principal_type enum('admin','teacher','student') NULL,
      actor_principal_id bigint unsigned NULL,
      subject_principal_type enum('admin','teacher','student') NULL,
      subject_principal_id bigint unsigned NULL,
      target_type varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      target_key varchar(255) COLLATE utf8mb4_bin NOT NULL,
      reason_code varchar(96) CHARACTER SET ascii COLLATE ascii_bin NULL,
      request_id varchar(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
      before_state json NULL,
      after_state json NULL,
      metadata json NULL,
      schema_version smallint unsigned NOT NULL DEFAULT '1',
      PRIMARY KEY (id),
      KEY authz_audit_occurred_index (occurred_at, id),
      KEY authz_audit_transaction_index (transaction_id),
      KEY authz_audit_actor_index (actor_principal_type, actor_principal_id, occurred_at),
      KEY authz_audit_subject_index (subject_principal_type, subject_principal_id, occurred_at),
      KEY authz_audit_target_index (target_type, target_key, occurred_at),
      CONSTRAINT authz_audit_actor_pair_check CHECK ((actor_principal_type IS NULL AND actor_principal_id IS NULL) OR (actor_principal_type IS NOT NULL AND actor_principal_id IS NOT NULL)),
      CONSTRAINT authz_audit_subject_pair_check CHECK ((subject_principal_type IS NULL AND subject_principal_id IS NULL) OR (subject_principal_type IS NOT NULL AND subject_principal_id IS NOT NULL)),
      CONSTRAINT authz_audit_category_check CHECK (REGEXP_LIKE(category, '^[a-z][a-z0-9_.-]{0,63}$', 'c')),
      CONSTRAINT authz_audit_event_type_check CHECK (REGEXP_LIKE(event_type, '^[a-z][a-z0-9_.-]{0,95}$', 'c'))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await queryRunner.query(`CREATE TRIGGER authz_resources_validate_insert BEFORE INSERT ON authz_resources FOR EACH ROW
      BEGIN IF NEW.id <> 0 AND NEW.parent_resource_id = NEW.id THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'resource cannot be its own parent'; END IF; END`);
    await queryRunner.query(`CREATE TRIGGER authz_resources_key_immutable BEFORE UPDATE ON authz_resources FOR EACH ROW
      BEGIN
        IF BINARY NEW.resource_key <> BINARY OLD.resource_key THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'resource_key is immutable'; END IF;
        IF NEW.parent_resource_id = NEW.id THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'resource cannot be its own parent'; END IF;
      END`);
    await queryRunner.query(`CREATE TRIGGER authz_actions_key_immutable BEFORE UPDATE ON authz_actions FOR EACH ROW
      BEGIN IF BINARY NEW.action_key <> BINARY OLD.action_key THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'action_key is immutable'; END IF; END`);
    await queryRunner.query(`CREATE TRIGGER authz_scope_keys_immutable BEFORE UPDATE ON authz_scope_definitions FOR EACH ROW
      BEGIN IF BINARY NEW.scope_key <> BINARY OLD.scope_key OR BINARY NEW.provider_key <> BINARY OLD.provider_key THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'scope keys are immutable'; END IF; END`);
    await queryRunner.query(`CREATE TRIGGER authz_roles_key_immutable BEFORE UPDATE ON authz_roles FOR EACH ROW
      BEGIN IF BINARY NEW.role_key <> BINARY OLD.role_key THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'role_key is immutable'; END IF; END`);
    await queryRunner.query(`CREATE TRIGGER authz_job_titles_key_immutable BEFORE UPDATE ON authz_job_titles FOR EACH ROW
      BEGIN IF BINARY NEW.job_title_key <> BINARY OLD.job_title_key THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'job_title_key is immutable'; END IF; END`);
    await queryRunner.query(`CREATE TRIGGER authz_resource_actions_validate_insert BEFORE INSERT ON authz_resource_actions FOR EACH ROW
      BEGIN DECLARE expected_key varchar(225) CHARACTER SET ascii COLLATE ascii_bin;
        SELECT CONCAT(r.resource_key, ':', a.action_key) INTO expected_key FROM authz_resources r JOIN authz_actions a ON a.id = NEW.action_id WHERE r.id = NEW.resource_id;
        IF expected_key IS NULL OR BINARY NEW.permission_key <> BINARY expected_key THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'permission_key must equal resource_key:action_key'; END IF;
      END`);
    await queryRunner.query(`CREATE TRIGGER authz_resource_actions_immutable BEFORE UPDATE ON authz_resource_actions FOR EACH ROW
      BEGIN IF NEW.resource_id <> OLD.resource_id OR NEW.action_id <> OLD.action_id OR BINARY NEW.permission_key <> BINARY OLD.permission_key THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'resource action identity is immutable'; END IF; END`);
    await queryRunner.query(`CREATE TRIGGER authz_audit_events_no_update BEFORE UPDATE ON authz_audit_events FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'authorization audit events are append-only'`);
    await queryRunner.query(`CREATE TRIGGER authz_audit_events_no_delete BEFORE DELETE ON authz_audit_events FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'authorization audit events are append-only'`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const trigger of [
      'authz_audit_events_no_delete', 'authz_audit_events_no_update', 'authz_resource_actions_immutable',
      'authz_resource_actions_validate_insert', 'authz_job_titles_key_immutable', 'authz_roles_key_immutable',
      'authz_scope_keys_immutable', 'authz_actions_key_immutable', 'authz_resources_key_immutable', 'authz_resources_validate_insert',
    ]) await queryRunner.query(`DROP TRIGGER IF EXISTS \`${trigger}\``);
    for (const table of [...authorizationTableNames].reverse()) await queryRunner.query(`DROP TABLE IF EXISTS \`${table}\``);
  }
}
