import { Column, CreateDateColumn, DeleteDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { legacyIdentityCollation } from './identity-schema.constants';

@Entity({ name: 'teachers' })
export class TeacherEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'name', type: 'varchar', length: 255, collation: legacyIdentityCollation }) name!: string;
  @Column({ name: 'code', type: 'varchar', length: 255, collation: legacyIdentityCollation }) code!: string;
  @Column({ name: 'user_name', type: 'varchar', length: 255, collation: legacyIdentityCollation }) userName!: string;
  @Column({ name: 'email', type: 'varchar', length: 255, nullable: true, collation: legacyIdentityCollation }) email!: string | null;
  @Column({ name: 'phone', type: 'varchar', length: 255, nullable: true, collation: legacyIdentityCollation }) phone!: string | null;
  @Column({ name: 'whatsapp', type: 'varchar', length: 255, nullable: true, collation: legacyIdentityCollation }) whatsapp!: string | null;
  @Column({ name: 'national_id', type: 'varchar', length: 255, nullable: true, collation: legacyIdentityCollation }) nationalId!: string | null;
  @Column({ name: 'address', type: 'varchar', length: 255, nullable: true, collation: legacyIdentityCollation }) address!: string | null;
  @Column({ name: 'notes', type: 'text', nullable: true, collation: legacyIdentityCollation }) notes!: string | null;
  @Column({ name: 'password', type: 'varchar', length: 255, select: false, collation: legacyIdentityCollation }) password!: string;
  @Column({ name: 'image', type: 'varchar', length: 255, nullable: true, collation: legacyIdentityCollation }) image!: string | null;
  @Column({ name: 'employment_type', type: 'varchar', length: 255, nullable: true, default: 'full_time', collation: legacyIdentityCollation }) employmentType!: string | null;
  @Column({ name: 'salary', type: 'decimal', precision: 8, scale: 2, default: '0.00' }) salary!: string;
  @Column({ name: 'active', type: 'tinyint', width: 1, default: () => '1' }) active!: boolean;
  @Column({ name: 'remember_token', type: 'varchar', length: 100, nullable: true, select: false, collation: legacyIdentityCollation }) rememberToken!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;
}
