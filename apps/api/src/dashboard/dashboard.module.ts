import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FinanceEntity } from '../financials/expenses/entities/finance.entity';
import { StudentTransactionDetailEntity } from '../financials/student-transactions/entities/student-transaction-detail.entity';
import { TeacherTransactionDetailEntity } from '../financials/teacher-transactions/entities/teacher-transaction-detail.entity';
import { GroupScheduleEntity } from '../groups/group-schedules/entities/group-schedule.entity';
import { GroupEntity } from '../groups/groups/entities/group.entity';
import { AdminEntity } from '../identity/entities/admin.entity';
import { StudentEntity } from '../identity/entities/student.entity';
import { TeacherEntity } from '../identity/entities/teacher.entity';
import { ClassroomEntity } from '../settings/classrooms/entities/classroom.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({})
export class DashboardModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: DashboardModule,
      imports: enabled
        ? [
            TypeOrmModule.forFeature([
              StudentEntity,
              TeacherEntity,
              AdminEntity,
              GroupEntity,
              ClassroomEntity,
              FinanceEntity,
              StudentTransactionDetailEntity,
              TeacherTransactionDetailEntity,
              GroupScheduleEntity,
            ]),
          ]
        : [],
      controllers: enabled ? [DashboardController] : [],
      providers: enabled ? [DashboardService] : [],
    };
  }
}
