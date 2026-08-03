import { Column, DeleteDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { ExpenseTypeTranslationEntity } from './expense-type-translation.entity';

@Entity({ name: 'expenses_types' })
export class ExpenseTypeEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;
  @Column({ type: 'tinyint', width: 1, default: () => '1' }) active!: boolean;
  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;
  @OneToMany(() => ExpenseTypeTranslationEntity, (translation) => translation.expenseType)
  translations!: ExpenseTypeTranslationEntity[];
}
