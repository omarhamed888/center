import {
  Column,
  DeleteDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';
import { TeacherTransactionDetailEntity } from './teacher-transaction-detail.entity';

/** Legacy `teacher_transactions` mapping (no Nest migration). SoftDeletes. */
@Entity({ name: 'teacher_transactions' })
export class TeacherTransactionEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({ name: 'billing_month', type: 'varchar', length: 255 }) billingMonth!: string;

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

  @OneToMany(() => TeacherTransactionDetailEntity, (detail) => detail.transaction)
  details!: TeacherTransactionDetailEntity[];
}
