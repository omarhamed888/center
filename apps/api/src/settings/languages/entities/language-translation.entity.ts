import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { LanguageEntity } from './language.entity';

@Entity({ name: 'language_translations' })
export class LanguageTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'language_id', type: 'bigint', unsigned: true }) languageId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => LanguageEntity, (language) => language.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'language_id' })
  language!: LanguageEntity;
}
