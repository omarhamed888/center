import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { TypeEntity } from './type.entity';

@Entity({ name: 'type_translations' })
export class TypeTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'type_id', type: 'bigint', unsigned: true }) typeId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => TypeEntity, (type) => type.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'type_id' })
  type!: TypeEntity;
}
