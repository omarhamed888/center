import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExamEnrollmentEntity } from '../exams/exam-enrollments/entities/exam-enrollment.entity';
import { FinanceEntity } from '../financials/expenses/entities/finance.entity';
import { StudentTransactionDetailEntity } from '../financials/student-transactions/entities/student-transaction-detail.entity';
import { StudentTransactionEntity } from '../financials/student-transactions/entities/student-transaction.entity';
import { StudentAttendanceEntity } from '../groups/group-sessions/entities/student-attendance.entity';
import { StudentEntity } from '../identity/entities/student.entity';
import { StudentGroupEntity } from '../people/students/entities/student-group.entity';
import { SheetsController } from './sheets.controller';
import { SheetsService } from './sheets.service';

@Module({})
export class SheetsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: SheetsModule,
      imports: enabled
        ? [
            TypeOrmModule.forFeature([
              FinanceEntity,
              ExamEnrollmentEntity,
              StudentAttendanceEntity,
              StudentEntity,
              StudentGroupEntity,
              StudentTransactionDetailEntity,
              StudentTransactionEntity,
            ]),
          ]
        : [],
      controllers: enabled ? [SheetsController] : [],
      providers: enabled ? [SheetsService] : [],
    };
  }
}
