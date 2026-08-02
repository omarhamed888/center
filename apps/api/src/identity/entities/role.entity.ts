import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { bigintStringTransformer } from './bigint-string.transformer';
import { legacyIdentityCollation } from './identity-schema.constants';

@Entity({ name: 'roles' })
export class RoleEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'name', type: 'varchar', length: 255, collation: legacyIdentityCollation }) name!: string;
  @Column({ name: 'guard_name', type: 'varchar', length: 255, collation: legacyIdentityCollation }) guardName!: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
