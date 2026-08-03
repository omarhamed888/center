import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';

/** Legacy `student_attendances` mapping (no Nest migration). */
@Entity({ name: 'student_attendances' })
export class StudentAttendanceEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'group_session_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  groupSessionId!: string;

  @Column({
    name: 'student_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  studentId!: string;

  @Column({ name: 'active', type: 'tinyint', width: 1, default: () => '0' }) active!: boolean;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
