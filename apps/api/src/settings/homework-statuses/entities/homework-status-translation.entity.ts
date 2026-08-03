import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { HomeworkStatusEntity } from './homework-status.entity';

@Entity({ name: 'homework_status_translations' })
export class HomeworkStatusTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'homework_status_id', type: 'bigint', unsigned: true }) homeworkStatusId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => HomeworkStatusEntity, (status) => status.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'homework_status_id' })
  homeworkStatus!: HomeworkStatusEntity;
}
