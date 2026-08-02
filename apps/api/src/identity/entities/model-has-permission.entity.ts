import { Column, Entity, PrimaryColumn } from 'typeorm';
import { bigintStringTransformer } from './bigint-string.transformer';

@Entity({ name: 'model_has_permissions' })
export class ModelHasPermissionEntity {
  @PrimaryColumn({ name: 'permission_id', type: 'bigint', unsigned: true, transformer: bigintStringTransformer }) permissionId!: string;
  @PrimaryColumn({ name: 'model_type', type: 'varchar', length: 255 }) modelType!: string;
  @PrimaryColumn({ name: 'model_id', type: 'bigint', unsigned: true, transformer: bigintStringTransformer }) modelId!: string;
}
