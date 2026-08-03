import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';

/** Legacy `exam_grades` mapping (no Nest migration). No SoftDeletes. */
@Entity({ name: 'exam_grades' })
export class ExamGradeEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'test_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  testId!: string | null;

  @Column({
    name: 'student_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  studentId!: string | null;

  @Column({
    name: 'academic_year_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  academicYearId!: string | null;

  @Column({ name: 'attend', type: 'tinyint', width: 1, default: () => '1' }) attend!: boolean;

  @Column({ name: 'grade', type: 'decimal', precision: 8, scale: 2, nullable: true })
  grade!: string | null;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
