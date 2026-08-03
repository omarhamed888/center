import { Column, DeleteDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';

/** Minimal legacy `groups` mapping for student enrollment FK checks (no Nest migration). */
@Entity({ name: 'groups' })
export class GroupEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({
    name: 'academic_year_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  academicYearId!: string | null;
  @Column({ name: 'active', type: 'tinyint', width: 1, default: () => '1' }) active!: boolean;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;
}
