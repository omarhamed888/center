import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthSessions1710000000000 implements MigrationInterface {
  name = 'CreateAuthSessions1710000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE \`auth_sessions\` (
      \`id\` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`token_hash\` binary(32) NOT NULL,
      \`credential_fingerprint\` binary(32) NOT NULL,
      \`principal_type\` enum('admin','teacher','student') NOT NULL,
      \`principal_id\` bigint unsigned NOT NULL,
      \`remember\` tinyint(1) NOT NULL DEFAULT '0',
      \`issued_at\` timestamp NOT NULL,
      \`last_seen_at\` timestamp NOT NULL,
      \`expires_at\` timestamp NOT NULL,
      \`confirmed_at\` timestamp NULL DEFAULT NULL,
      \`revoked_at\` timestamp NULL DEFAULT NULL,
      \`revoke_reason\` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`session_version\` int unsigned NOT NULL DEFAULT '1',
      \`authorization_version\` int unsigned NOT NULL DEFAULT '1',
      \`updated_at\` timestamp NULL DEFAULT NULL,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`auth_sessions_token_hash_unique\` (\`token_hash\`),
      KEY \`auth_sessions_principal_active_index\` (\`principal_type\`, \`principal_id\`, \`revoked_at\`, \`expires_at\`),
      KEY \`auth_sessions_expires_at_index\` (\`expires_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    await queryRunner.query(`CREATE TABLE \`auth_login_attempts\` (
      \`key_hash\` binary(32) NOT NULL,
      \`attempt_count\` tinyint unsigned NOT NULL,
      \`reset_at\` timestamp NOT NULL,
      \`updated_at\` timestamp NOT NULL,
      PRIMARY KEY (\`key_hash\`),
      KEY \`auth_login_attempts_reset_at_index\` (\`reset_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS `auth_login_attempts`');
    await queryRunner.query('DROP TABLE IF EXISTS `auth_sessions`');
  }
}
