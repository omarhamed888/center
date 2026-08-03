import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { SubjectEntity } from './subject.entity';

@Entity({ name: 'subject_translations' })
export class SubjectTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'subject_id', type: 'bigint', unsigned: true }) subjectId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => SubjectEntity, (subject) => subject.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subject_id' })
  subject!: SubjectEntity;
}
