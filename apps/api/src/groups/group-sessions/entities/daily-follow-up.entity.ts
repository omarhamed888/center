import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';

/**
 * Legacy `daily_follow_ups` mapping (no Nest migration).
 * Used on session create (default rows). HTTP daily-follow-up update deferred.
 */
@Entity({ name: 'daily_follow_ups' })
export class DailyFollowUpEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'group_session_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  groupSessionId!: string | null;

  @Column({
    name: 'student_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  studentId!: string | null;

  @Column({
    name: 'homework_status_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  homeworkStatusId!: string | null;

  @Column({
    name: 'student_behavior_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  studentBehaviorId!: string | null;

  @Column({
    name: 'daily_study_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  dailyStudyId!: string | null;

  @Column({
    name: 'academic_year_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  academicYearId!: string | null;

  @Column({ name: 'note', type: 'varchar', length: 255, nullable: true }) note!: string | null;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
