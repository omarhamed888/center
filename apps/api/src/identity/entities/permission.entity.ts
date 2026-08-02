import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { bigintStringTransformer } from './bigint-string.transformer';
import { legacyIdentityCollation } from './identity-schema.constants';

@Entity({ name: 'permissions' })
export class PermissionEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'name', type: 'varchar', length: 255, collation: legacyIdentityCollation }) name!: string;
  @Column({ name: 'guard_name', type: 'varchar', length: 255, collation: legacyIdentityCollation }) guardName!: string;
  @Column({ name: 'permission_order', type: 'int', nullable: true }) permissionOrder!: number | null;
  @Column({ name: 'permission_group_id', type: 'bigint', unsigned: true, nullable: true, transformer: bigintStringTransformer }) permissionGroupId!: string | null;
  @Column({ name: 'permission_icon', type: 'varchar', length: 255, nullable: true, collation: legacyIdentityCollation }) permissionIcon!: string | null;
  @Column({ name: 'permission_url', type: 'varchar', length: 255, nullable: true, collation: legacyIdentityCollation }) permissionUrl!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
