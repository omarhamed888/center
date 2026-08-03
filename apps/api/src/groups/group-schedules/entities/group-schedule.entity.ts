import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';

/**
 * Legacy `group_schedules` mapping (no Nest migration).
 * Laravel GroupSchedule has no SoftDeletes — hard delete only.
 */
@Entity({ name: 'group_schedules' })
export class GroupScheduleEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'group_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  groupId!: string;

  @Column({
    name: 'subject_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  subjectId!: string | null;

  @Column({ name: 'day_of_week', type: 'tinyint' }) dayOfWeek!: number;

  /** MySQL TIME — stored/read as `HH:MM:SS` strings. */
  @Column({ name: 'start_time', type: 'time' }) startTime!: string;

  @Column({ name: 'end_time', type: 'time' }) endTime!: string;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
