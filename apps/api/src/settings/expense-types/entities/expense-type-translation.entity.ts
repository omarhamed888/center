import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ExpenseTypeEntity } from './expense-type.entity';

@Entity({ name: 'expenses_type_translations' })
export class ExpenseTypeTranslationEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'expenses_type_id', type: 'bigint', unsigned: true }) expensesTypeId!: string;
  @Column({ type: 'varchar', length: 255 }) locale!: string;
  @Column({ type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @ManyToOne(() => ExpenseTypeEntity, (expenseType) => expenseType.translations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'expenses_type_id' })
  expenseType!: ExpenseTypeEntity;
}
