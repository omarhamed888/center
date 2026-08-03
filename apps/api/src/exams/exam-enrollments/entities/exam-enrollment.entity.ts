import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';
import { ExamEnrollmentGradeEntity } from './exam-enrollment-grade.entity';

/** Legacy `exam_enrollments` mapping (no Nest migration). No SoftDeletes / no active. */
@Entity({ name: 'exam_enrollments' })
export class ExamEnrollmentEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({ type: 'varchar', length: 255 }) name!: string;

  @Column({ type: 'varchar', length: 255, nullable: true }) image!: string | null;

  @Column({ name: 'test_date', type: 'date', nullable: true }) testDate!: string | null;

  @Column({
    name: 'group_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  groupId!: string | null;

  @Column({
    name: 'academic_year_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  academicYearId!: string | null;

  @Column({
    name: 'teacher_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  teacherId!: string | null;

  @Column({
    name: 'subject_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  subjectId!: string | null;

  @Column({ name: 'final_grade', type: 'int', default: 0 }) finalGrade!: number;

  @Column({
    name: 'grading_type',
    type: 'enum',
    enum: ['percentage', 'absolute'],
    default: 'absolute',
  })
  gradingType!: 'percentage' | 'absolute';

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;

  @OneToMany(() => ExamEnrollmentGradeEntity, (grade) => grade.examEnrollment)
  grades!: ExamEnrollmentGradeEntity[];
}
