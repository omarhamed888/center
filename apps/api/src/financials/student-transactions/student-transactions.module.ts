import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentEntity } from '../../identity/entities/student.entity';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import { PaymentStatusEntity } from '../../settings/payment-statuses/entities/payment-status.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { StudentTransactionDetailEntity } from './entities/student-transaction-detail.entity';
import { StudentTransactionEntity } from './entities/student-transaction.entity';
import { StudentTransactionsController } from './student-transactions.controller';
import { StudentTransactionsService } from './student-transactions.service';

@Module({})
export class StudentTransactionsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: StudentTransactionsModule,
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
      controllers: enabled ? [StudentTransactionsController] : [],
      providers: enabled ? [StudentTransactionsService] : [],
    };
  }
}
