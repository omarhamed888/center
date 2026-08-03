import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';
import { GroupEntity } from './group.entity';

@Entity({ name: 'group_translations' })
export class GroupTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'group_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  groupId!: string;

  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;

  @ManyToOne(() => GroupEntity, (group) => group.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'group_id' })
  group!: GroupEntity;
}
