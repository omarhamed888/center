import { Column, DeleteDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { SubjectTranslationEntity } from './subject-translation.entity';

@Entity({ name: 'subjects' })
export class SubjectEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'department_id', type: 'bigint', unsigned: true, nullable: true }) departmentId!: string | null;
  @Column({ type: 'tinyint', width: 1, default: () => '1' }) active!: boolean;
  @Column({ name: 'final_grade', type: 'int', default: 0 }) finalGrade!: number;
  @Column({ name: 'grading_type', type: 'enum', enum: ['percentage', 'absolute'], default: 'absolute' })
  gradingType!: 'percentage' | 'absolute';
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;
  @OneToMany(() => SubjectTranslationEntity, (translation) => translation.subject) translations!: SubjectTranslationEntity[];
}
