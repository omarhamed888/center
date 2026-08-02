import { Column, CreateDateColumn, DeleteDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity({ name: 'admins' })
export class AdminEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({ name: 'name', type: 'varchar', length: 255 }) name!: string;
  @Column({ name: 'code', type: 'varchar', length: 255 }) code!: string;
  @Column({ name: 'user_name', type: 'varchar', length: 255 }) userName!: string;
  @Column({ name: 'email', type: 'varchar', length: 255, nullable: true }) email!: string | null;
  @Column({ name: 'phone', type: 'varchar', length: 255, nullable: true }) phone!: string | null;
  @Column({ name: 'national_id', type: 'varchar', length: 255, nullable: true }) nationalId!: string | null;
  @Column({ name: 'password', type: 'varchar', length: 255, select: false }) password!: string;
  @Column({ name: 'image', type: 'varchar', length: 255, nullable: true }) image!: string | null;
  @Column({ name: 'active', type: 'tinyint', width: 1, default: () => '1' }) active!: boolean;
  @Column({ name: 'remember_token', type: 'varchar', length: 100, nullable: true, select: false }) rememberToken!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;
}
