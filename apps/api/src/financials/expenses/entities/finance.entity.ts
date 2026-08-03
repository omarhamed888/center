import {
  Column,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';

/**
 * Legacy `finances` mapping for Expenses CRUD (no Nest migration). SoftDeletes.
 * OwenIt Auditable on Laravel — operational mutation audit deferred.
 */
@Entity({ name: 'finances' })
export class FinanceEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'expenses_type_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  expensesTypeId!: string | null;

  @Column({ type: 'decimal', precision: 8, scale: 2, nullable: true }) value!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true }) note!: string | null;

  @Column({ name: 'finance_date', type: 'date', nullable: true }) financeDate!: string | null;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;
}
