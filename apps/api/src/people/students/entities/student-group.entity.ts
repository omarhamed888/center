import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';

/** Minimal legacy `student_groups` mapping (no Nest migration). */
@Entity({ name: 'student_groups' })
export class StudentGroupEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;
  @Column({
    name: 'academic_year_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  academicYearId!: string | null;
  @Column({
    name: 'student_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  studentId!: string | null;
  @Column({
    name: 'group_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  groupId!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
