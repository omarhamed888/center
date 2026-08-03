import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { BehaviorEntity } from './behavior.entity';

@Entity({ name: 'student_behavior_translations' })
export class BehaviorTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'student_behavior_id', type: 'bigint', unsigned: true }) behaviorId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => BehaviorEntity, (behavior) => behavior.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_behavior_id' })
  behavior!: BehaviorEntity;
}
