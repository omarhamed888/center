import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { TotalGradeRatingEntity } from './total-grade-rating.entity';

@Entity({ name: 'total_grades' })
export class TotalGradeEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'final_grade', type: 'int', default: 0 }) finalGrade!: number;
  @Column({ name: 'grading_type', type: 'enum', enum: ['percentage', 'absolute'], default: 'absolute' })
  gradingType!: 'percentage' | 'absolute';
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @OneToMany(() => TotalGradeRatingEntity, (rating) => rating.totalGrade)
  ratings!: TotalGradeRatingEntity[];
}
