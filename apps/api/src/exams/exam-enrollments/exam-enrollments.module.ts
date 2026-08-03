import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { GroupTeacherSubjectEntity } from '../../groups/groups/entities/group-teacher-subject.entity';
import { GradeEntity } from '../../settings/grades/entities/grade.entity';
import { GradeTranslationEntity } from '../../settings/grades/entities/grade-translation.entity';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { ExamEnrollmentGradeEntity } from './entities/exam-enrollment-grade.entity';
import { ExamEnrollmentEntity } from './entities/exam-enrollment.entity';
import { ExamEnrollmentsController } from './exam-enrollments.controller';
import { ExamEnrollmentsService } from './exam-enrollments.service';

@Module({})
export class ExamEnrollmentsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: ExamEnrollmentsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          ExamEnrollmentEntity,
          ExamEnrollmentGradeEntity,
          GroupEntity,
          GroupTeacherSubjectEntity,
          SubjectEntity,
          GradeEntity,
          GradeTranslationEntity,
          StudentGroupEntity,
        ])]
        : [],
      controllers: enabled ? [ExamEnrollmentsController] : [],
      providers: enabled ? [ExamEnrollmentsService] : [],
    };
  }
}
