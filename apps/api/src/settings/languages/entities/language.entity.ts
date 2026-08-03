import { Column, DeleteDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { LanguageTranslationEntity } from './language-translation.entity';

@Entity({ name: 'languages' })
export class LanguageEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ type: 'varchar', length: 255, unique: true }) code!: string;
  @Column({ type: 'varchar', length: 255, nullable: true }) image!: string | null;
  @Column({ type: 'tinyint', width: 1, default: () => '0' }) rtl!: boolean;
  @Column({ type: 'tinyint', width: 1, default: () => '1' }) active!: boolean;
  @Column({ name: 'default', type: 'tinyint', width: 1, default: () => '0' }) isDefault!: boolean;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;
  @OneToMany(() => LanguageTranslationEntity, (translation) => translation.language)
  translations!: LanguageTranslationEntity[];
}
