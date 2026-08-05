import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExamEnrollmentGradeEntity } from '../../exams/exam-enrollments/entities/exam-enrollment-grade.entity';
import { ExamGradeEntity } from '../../exams/exam-grades/entities/exam-grade.entity';
import { DailyFollowUpEntity } from '../../groups/group-sessions/entities/daily-follow-up.entity';
import { GroupSessionEntity } from '../../groups/group-sessions/entities/group-session.entity';
import { StudentAttendanceEntity } from '../../groups/group-sessions/entities/student-attendance.entity';
import { MonthlyStudentReportController } from '../monthly-student/monthly-student.controller';
import { FullReportController } from './full-report.controller';
import { FullReportService } from './full-report.service';

@Module({})
export class FullReportModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: FullReportModule,
      imports: enabled
        ? [
            TypeOrmModule.forFeature([
              GroupSessionEntity,
              StudentAttendanceEntity,
              DailyFollowUpEntity,
              ExamGradeEntity,
              ExamEnrollmentGradeEntity,
            ]),
          ]
        : [],
      controllers: enabled ? [FullReportController, MonthlyStudentReportController] : [],
      providers: enabled ? [FullReportService] : [],
      exports: enabled ? [FullReportService] : [],
    };
  }
}
