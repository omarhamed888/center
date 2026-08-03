import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExamEnrollmentGradeEntity } from '../../exams/exam-enrollments/entities/exam-enrollment-grade.entity';
import { ExamEnrollmentEntity } from '../../exams/exam-enrollments/entities/exam-enrollment.entity';
import { ExamGradeEntity } from '../../exams/exam-grades/entities/exam-grade.entity';
import { StudentsGradesController } from './students-grades.controller';
import { StudentsGradesService } from './students-grades.service';

@Module({})
export class StudentsGradesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: StudentsGradesModule,
      imports: enabled
        ? [
            TypeOrmModule.forFeature([
              ExamGradeEntity,
              ExamEnrollmentEntity,
              ExamEnrollmentGradeEntity,
            ]),
          ]
        : [],
      controllers: enabled ? [StudentsGradesController] : [],
      providers: enabled ? [StudentsGradesService] : [],
    };
  }
}
