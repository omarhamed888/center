import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExamEnrollmentEntity } from '../../exams/exam-enrollments/entities/exam-enrollment.entity';
import { FinanceEntity } from '../../financials/expenses/entities/finance.entity';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { GroupSessionEntity } from '../../groups/group-sessions/entities/group-session.entity';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { ClassroomEntity } from '../../settings/classrooms/entities/classroom.entity';
import { StatisticsReportController } from './statistics.controller';
import { StatisticsReportService } from './statistics.service';

@Module({})
export class StatisticsReportModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: StatisticsReportModule,
      imports: enabled
        ? [
            TypeOrmModule.forFeature([
              StudentEntity,
              TeacherEntity,
              AdminEntity,
              ClassroomEntity,
              GroupEntity,
              StudentGroupEntity,
              GroupSessionEntity,
              ExamEnrollmentEntity,
              FinanceEntity,
            ]),
          ]
        : [],
      controllers: enabled ? [StatisticsReportController] : [],
      providers: enabled ? [StatisticsReportService] : [],
    };
  }
}
