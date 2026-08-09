import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentEntity } from '../../identity/entities/student.entity';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import { PaymentStatusEntity } from '../../settings/payment-statuses/entities/payment-status.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { StudentTransactionDetailEntity } from '../student-transactions/entities/student-transaction-detail.entity';
import { StudentTransactionEntity } from '../student-transactions/entities/student-transaction.entity';
import { GroupTransactionsController } from './group-transactions.controller';
import { GroupTransactionsService } from './group-transactions.service';

@Module({})
export class GroupTransactionsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: GroupTransactionsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          StudentTransactionEntity,
          StudentTransactionDetailEntity,
          GroupEntity,
          StudentEntity,
          AcademicYearEntity,
          PaymentStatusEntity,
          StudentGroupEntity,
        ])]
        : [],
      controllers: enabled ? [GroupTransactionsController] : [],
      providers: enabled ? [GroupTransactionsService] : [],
    };
  }
}
