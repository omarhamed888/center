import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { GradeEntity } from './grade.entity';

@Entity({ name: 'grade_setting_translations' })
export class GradeTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'grade_settings_id', type: 'bigint', unsigned: true }) gradeSettingsId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => GradeEntity, (grade) => grade.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'grade_settings_id' })
  grade!: GradeEntity;
}
