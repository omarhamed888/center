import {
  Column,
  DeleteDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';
import { StudentTransactionDetailEntity } from './student-transaction-detail.entity';

/** Legacy `student_transactions` mapping (no Nest migration). SoftDeletes. */
@Entity({ name: 'student_transactions' })
export class StudentTransactionEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({ name: 'billing_month', type: 'varchar', length: 255 }) billingMonth!: string;

  @Column({
    name: 'group_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  groupId!: string | null;

  @Column({
    name: 'academic_year_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  academicYearId!: string | null;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;

  @OneToMany(() => StudentTransactionDetailEntity, (detail) => detail.transaction)
  details!: StudentTransactionDetailEntity[];
}
