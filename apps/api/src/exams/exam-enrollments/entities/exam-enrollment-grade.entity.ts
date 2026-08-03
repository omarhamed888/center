import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';
import { GradeEntity } from '../../../settings/grades/entities/grade.entity';
import { ExamEnrollmentEntity } from './exam-enrollment.entity';

/** Legacy `exam_enrollment_grades` mapping (no Nest migration). */
@Entity({ name: 'exam_enrollment_grades' })
export class ExamEnrollmentGradeEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'exam_enrollments_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  examEnrollmentsId!: string;

  @Column({
    name: 'grade_settings_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  gradeSettingsId!: string;

  @Column({ name: 'min_value', type: 'int' }) minValue!: number;
  @Column({ name: 'max_value', type: 'int' }) maxValue!: number;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;

  @ManyToOne(() => ExamEnrollmentEntity, (exam) => exam.grades, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'exam_enrollments_id' })
  examEnrollment!: ExamEnrollmentEntity;

  @ManyToOne(() => GradeEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'grade_settings_id' })
  gradeSettings!: GradeEntity;
}
