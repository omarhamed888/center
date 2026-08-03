import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { SettingTranslationEntity } from './setting-translation.entity';

@Entity({ name: 'settings' })
export class SettingEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ type: 'varchar', length: 255, unique: true }) key!: string;
  @Column({ type: 'varchar', length: 255, default: 'text' }) type!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @OneToMany(() => SettingTranslationEntity, (translation) => translation.setting)
  translations!: SettingTranslationEntity[];
}
