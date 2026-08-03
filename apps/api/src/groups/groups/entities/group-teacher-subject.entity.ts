import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';
import { GroupEntity } from './group.entity';

/** Legacy `group_teacher_subjects` pivot (no Nest migration). */
@Entity({ name: 'group_teacher_subjects' })
export class GroupTeacherSubjectEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'group_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  groupId!: string | null;

  @Column({
    name: 'subject_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  subjectId!: string | null;

  @Column({
    name: 'teacher_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  teacherId!: string | null;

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

  @ManyToOne(() => GroupEntity, (group) => group.teacherSubjects, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'group_id' })
  group!: GroupEntity | null;
}
