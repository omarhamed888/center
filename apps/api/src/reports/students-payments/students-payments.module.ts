import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentTransactionDetailEntity } from '../../financials/student-transactions/entities/student-transaction-detail.entity';
import { StudentTransactionEntity } from '../../financials/student-transactions/entities/student-transaction.entity';
import { StudentsPaymentsController } from './students-payments.controller';
import { StudentsPaymentsService } from './students-payments.service';

@Module({})
export class StudentsPaymentsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: StudentsPaymentsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([StudentTransactionDetailEntity, StudentTransactionEntity])]
        : [],
      controllers: enabled ? [StudentsPaymentsController] : [],
      providers: enabled ? [StudentsPaymentsService] : [],
    };
  }
}
