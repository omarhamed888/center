import {
  Column,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';
import { TeacherTransactionEntity } from './teacher-transaction.entity';

/**
 * Legacy `teacher_transaction_details` mapping (no Nest migration). SoftDeletes.
 * OwenIt Auditable on Laravel — operational mutation audit deferred.
 */
@Entity({ name: 'teacher_transaction_details' })
export class TeacherTransactionDetailEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'teacher_transaction_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  teacherTransactionId!: string | null;

  @Column({
    name: 'group_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  groupId!: string | null;

  @Column({
    name: 'teacher_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  teacherId!: string | null;

  @Column({
    name: 'subject_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  subjectId!: string | null;

  @Column({
    name: 'payment_type',
    type: 'varchar',
    length: 255,
    nullable: true,
    default: 'full_time',
  })
  paymentType!: string | null;

  @Column({ name: 'payment_date', type: 'datetime', nullable: true }) paymentDate!: Date | null;

  @Column({ type: 'double', precision: 8, scale: 2, default: 0 }) amount!: number;

  @Column({ type: 'double', precision: 8, scale: 2, default: 0 }) discounted!: number;

  @Column({ type: 'double', precision: 8, scale: 2, default: 0 }) bonus!: number;

  @Column({ type: 'double', precision: 8, scale: 2, default: 0 }) paid!: number;

  @Column({ type: 'double', precision: 8, scale: 2, default: 0 }) total!: number;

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

  @ManyToOne(() => TeacherTransactionEntity, (transaction) => transaction.details)
  @JoinColumn({ name: 'teacher_transaction_id' })
  transaction!: TeacherTransactionEntity;
}
