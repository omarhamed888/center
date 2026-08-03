import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';

/**
 * Legacy `group_sessions` mapping (no Nest migration).
 * Laravel GroupSession has no SoftDeletes — hard delete only.
 */
@Entity({ name: 'group_sessions' })
export class GroupSessionEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'group_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  groupId!: string;

  @Column({
    name: 'teacher_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  teacherId!: string;

  @Column({
    name: 'subject_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  subjectId!: string;

  @Column({
    name: 'academic_year_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  academicYearId!: string | null;

  @Column({ name: 'session_date', type: 'datetime' }) sessionDate!: Date | string;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
