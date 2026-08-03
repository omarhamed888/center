import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { SettingEntity } from './setting.entity';

@Entity({ name: 'setting_translations' })
export class SettingTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'setting_id', type: 'bigint', unsigned: true, nullable: true }) settingId!: string | null;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'text', nullable: true }) value!: string | null;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => SettingEntity, (setting) => setting.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'setting_id' })
  setting!: SettingEntity;
}
