import { Column, Entity, PrimaryColumn } from 'typeorm';
import { bigintStringTransformer } from './bigint-string.transformer';

@Entity({ name: 'model_has_roles' })
export class ModelHasRoleEntity {
  @PrimaryColumn({ name: 'role_id', type: 'bigint', unsigned: true, transformer: bigintStringTransformer }) roleId!: string;
  @PrimaryColumn({ name: 'model_type', type: 'varchar', length: 255 }) modelType!: string;
  @PrimaryColumn({ name: 'model_id', type: 'bigint', unsigned: true, transformer: bigintStringTransformer }) modelId!: string;
}
