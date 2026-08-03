import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { DailyStudyEntity } from './daily-study.entity';

@Entity({ name: 'daily_study_translations' })
export class DailyStudyTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'daily_study_id', type: 'bigint', unsigned: true }) dailyStudyId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => DailyStudyEntity, (dailyStudy) => dailyStudy.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'daily_study_id' })
  dailyStudy!: DailyStudyEntity;
}
