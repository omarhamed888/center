import {
  Column,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';
import { StudentTransactionEntity } from './student-transaction.entity';

/**
 * Legacy `student_transaction_details` mapping (no Nest migration). SoftDeletes.
 * OwenIt Auditable on Laravel — operational mutation audit deferred (settings/people omit it).
 */
@Entity({ name: 'student_transaction_details' })
export class StudentTransactionDetailEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'student_transaction_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  studentTransactionId!: string | null;

  @Column({
    name: 'student_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  studentId!: string | null;

  @Column({ name: 'payment_date', type: 'datetime', nullable: true }) paymentDate!: Date | null;

  @Column({ type: 'double', precision: 8, scale: 2, default: 0 }) amount!: number;

  @Column({ type: 'double', precision: 8, scale: 2, default: 0 }) discounted!: number;

  @Column({ type: 'double', precision: 8, scale: 2, default: 0 }) paid!: number;

  @Column({ type: 'double', precision: 8, scale: 2, default: 0 }) remain!: number;

  @Column({
    name: 'payment_status_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    default: 1,
    transformer: bigintStringTransformer,
  })
  paymentStatusId!: string | null;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;

  @ManyToOne(() => StudentTransactionEntity, (transaction) => transaction.details)
  @JoinColumn({ name: 'student_transaction_id' })
  transaction!: StudentTransactionEntity;
}
