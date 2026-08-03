import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import { ExamEnrollmentEntity } from '../exam-enrollments/entities/exam-enrollment.entity';
import { ExamGradeEntity } from './entities/exam-grade.entity';
import { ExamGradesController } from './exam-grades.controller';
import { ExamGradesService } from './exam-grades.service';

@Module({})
export class ExamGradesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: ExamGradesModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          ExamGradeEntity,
          ExamEnrollmentEntity,
          GroupEntity,
          StudentGroupEntity,
          StudentEntity,
          AcademicYearEntity,
        ])]
        : [],
      controllers: enabled ? [ExamGradesController] : [],
      providers: enabled ? [ExamGradesService] : [],
    };
  }
}
