import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { FinanceEntity } from '../../financials/expenses/entities/finance.entity';
import { StudentTransactionDetailEntity } from '../../financials/student-transactions/entities/student-transaction-detail.entity';
import { TeacherTransactionDetailEntity } from '../../financials/teacher-transactions/entities/teacher-transaction-detail.entity';
import { AuditEntity } from './entities/audit.entity';
import { TrackFinancialsController } from './track-financials.controller';
import { TrackFinancialsService } from './track-financials.service';

@Module({})
export class TrackFinancialsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: TrackFinancialsModule,
      imports: enabled
        ? [
            TypeOrmModule.forFeature([
              AuditEntity,
              AdminEntity,
              StudentEntity,
              TeacherEntity,
              StudentTransactionDetailEntity,
              TeacherTransactionDetailEntity,
              FinanceEntity,
            ]),
          ]
        : [],
      controllers: enabled ? [TrackFinancialsController] : [],
      providers: enabled ? [TrackFinancialsService] : [],
    };
  }
}
