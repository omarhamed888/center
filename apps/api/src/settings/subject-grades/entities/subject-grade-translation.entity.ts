import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { SubjectGradeEntity } from './subject-grade.entity';

@Entity({ name: 'grade_translations' })
export class SubjectGradeTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'grade_id', type: 'bigint', unsigned: true }) gradeId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => SubjectGradeEntity, (grade) => grade.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'grade_id' })
  grade!: SubjectGradeEntity;
}
