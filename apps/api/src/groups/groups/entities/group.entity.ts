import {
  Column,
  DeleteDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { bigintStringTransformer } from '../../../identity/entities/bigint-string.transformer';
import { GroupTeacherSubjectEntity } from './group-teacher-subject.entity';
import { GroupTranslationEntity } from './group-translation.entity';

/** Legacy `groups` mapping (no Nest migration). SoftDeletes + active. */
@Entity({ name: 'groups' })
export class GroupEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'bigint', unsigned: true }) id!: string;

  @Column({
    name: 'study_class_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  studyClassId!: string | null;

  @Column({
    name: 'classroom_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  classroomId!: string | null;

  @Column({
    name: 'academic_year_id',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    transformer: bigintStringTransformer,
  })
  academicYearId!: string | null;

  @Column({ name: 'active', type: 'tinyint', width: 1, default: () => '1' }) active!: boolean;

  @Column({
    name: 'payment_student',
    type: 'decimal',
    precision: 8,
    scale: 2,
    default: 0,
  })
  paymentStudent!: string;

  @Column({ name: 'student_number', type: 'int', default: 0 }) studentNumber!: number;

  @Column({ name: 'session_number', type: 'int', default: 0 }) sessionNumber!: number;

  @Column({ name: 'created_at', type: 'timestamp', nullable: true }) createdAt!: Date | null;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true }) deletedAt!: Date | null;

  @OneToMany(() => GroupTranslationEntity, (translation) => translation.group)
  translations!: GroupTranslationEntity[];

  @OneToMany(() => GroupTeacherSubjectEntity, (link) => link.group)
  teacherSubjects!: GroupTeacherSubjectEntity[];
}
