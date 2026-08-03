import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';

/**
 * Legacy OwenIt `audits` mapping for Track Financials report (no Nest migration).
 * Laravel uses `App\Models\CustomAudit` with computed appends.
 */
@Entity({ name: 'audits' })
export class AuditEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({ name: 'user_type', type: 'varchar', length: 255, nullable: true })
  userType!: string | null;

  @Column({
    name: 'user_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  userId!: string | null;

  @Column({ type: 'varchar', length: 255 }) event!: string;

  @Column({ name: 'auditable_type', type: 'varchar', length: 255 })
  auditableType!: string;

  @Column({
    name: 'auditable_id',
    type: 'bigint',
    unsigned: true,
    transformer: bigintStringTransformer,
  })
  auditableId!: string;

  @Column({ name: 'old_values', type: 'text', nullable: true })
  oldValues!: string | null;

  @Column({ name: 'new_values', type: 'text', nullable: true })
  newValues!: string | null;

  @Column({ type: 'text', nullable: true }) url!: string | null;

  @Column({ name: 'ip_address', type: 'varchar', length: 45, nullable: true })
  ipAddress!: string | null;

  @Column({ name: 'user_agent', type: 'varchar', length: 1023, nullable: true })
  userAgent!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true }) tags!: string | null;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
