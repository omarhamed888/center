import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { GradeEntity } from '../../grades/entities/grade.entity';
import { TotalGradeEntity } from './total-grade.entity';

@Entity({ name: 'total_grade_ratings' })
export class TotalGradeRatingEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'total_grades_id', type: 'bigint', unsigned: true }) totalGradesId!: string;
  @Column({ name: 'grade_settings_id', type: 'bigint', unsigned: true }) gradeSettingsId!: string;
  @Column({ name: 'min_value', type: 'double', precision: 8, scale: 2 }) minValue!: number;
  @Column({ name: 'max_value', type: 'double', precision: 8, scale: 2 }) maxValue!: number;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => TotalGradeEntity, (totalGrade) => totalGrade.ratings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'total_grades_id' })
  totalGrade!: TotalGradeEntity;
  @ManyToOne(() => GradeEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'grade_settings_id' })
  gradeSettings!: GradeEntity;
}
