import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TeacherTransactionDetailEntity } from '../../financials/teacher-transactions/entities/teacher-transaction-detail.entity';
import { TeacherTransactionEntity } from '../../financials/teacher-transactions/entities/teacher-transaction.entity';
import { TeachersPaymentsReportController } from './teachers-payments-report.controller';
import { TeachersPaymentsReportService } from './teachers-payments-report.service';

@Module({})
export class TeachersPaymentsReportModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: TeachersPaymentsReportModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([TeacherTransactionDetailEntity, TeacherTransactionEntity])]
        : [],
      controllers: enabled ? [TeachersPaymentsReportController] : [],
      providers: enabled ? [TeachersPaymentsReportService] : [],
    };
  }
}
