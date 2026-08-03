import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { PaymentStatusEntity } from './payment-status.entity';

@Entity({ name: 'payment_status_translations' })
export class PaymentStatusTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'payment_status_id', type: 'bigint', unsigned: true }) paymentStatusId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => PaymentStatusEntity, (status) => status.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'payment_status_id' })
  paymentStatus!: PaymentStatusEntity;
}
