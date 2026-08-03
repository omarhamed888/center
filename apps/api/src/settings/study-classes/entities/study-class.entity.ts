import { Column, DeleteDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { StudyClassTranslationEntity } from './study-class-translation.entity';

@Entity({ name: 'study_classes' })
export class StudyClassEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ type: 'tinyint', width: 1, default: () => '1' }) active!: boolean;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;
  @OneToMany(() => StudyClassTranslationEntity, (translation) => translation.studyClass) translations!: StudyClassTranslationEntity[];
}
