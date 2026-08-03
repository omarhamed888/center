import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { StudyClassEntity } from './study-class.entity';

@Entity({ name: 'study_class_translations' })
export class StudyClassTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'study_class_id', type: 'bigint', unsigned: true }) studyClassId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => StudyClassEntity, (studyClass) => studyClass.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'study_class_id' })
  studyClass!: StudyClassEntity;
}
