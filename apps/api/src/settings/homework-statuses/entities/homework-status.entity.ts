import { Column, DeleteDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { HomeworkStatusTranslationEntity } from './homework-status-translation.entity';

@Entity({ name: 'homework_statuses' })
export class HomeworkStatusEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ type: 'tinyint', width: 1, default: () => '1' }) active!: boolean;
  @Column({ type: 'varchar', length: 255, unique: true }) color!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;
  @OneToMany(() => HomeworkStatusTranslationEntity, (translation) => translation.homeworkStatus)
  translations!: HomeworkStatusTranslationEntity[];
}
