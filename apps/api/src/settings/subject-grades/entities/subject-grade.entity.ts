import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { SubjectGradeTranslationEntity } from './subject-grade-translation.entity';

@Entity({ name: 'grades' })
export class SubjectGradeEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'subject_id', type: 'bigint', unsigned: true }) subjectId!: string;
  @Column({ type: 'varchar', length: 255 }) color!: string;
  @Column({ name: 'min_value', type: 'int' }) minValue!: number;
  @Column({ name: 'max_value', type: 'int' }) maxValue!: number;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @OneToMany(() => SubjectGradeTranslationEntity, (translation) => translation.grade)
  translations!: SubjectGradeTranslationEntity[];
}
