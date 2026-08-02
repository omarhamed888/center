import { Entity, PrimaryColumn } from 'typeorm';
import { bigintStringTransformer } from './bigint-string.transformer';

@Entity({ name: 'role_has_permissions' })
export class RoleHasPermissionEntity {
  @PrimaryColumn({ name: 'permission_id', type: 'bigint', unsigned: true, transformer: bigintStringTransformer }) permissionId!: string;
  @PrimaryColumn({ name: 'role_id', type: 'bigint', unsigned: true, transformer: bigintStringTransformer }) roleId!: string;
}
