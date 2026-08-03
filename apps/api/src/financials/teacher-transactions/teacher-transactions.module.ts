import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import { PaymentStatusEntity } from '../../settings/payment-statuses/entities/payment-status.entity';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import { TeacherTransactionDetailEntity } from './entities/teacher-transaction-detail.entity';
import { TeacherTransactionEntity } from './entities/teacher-transaction.entity';
import { TeacherTransactionsController } from './teacher-transactions.controller';
import { TeacherTransactionsService } from './teacher-transactions.service';

@Module({})
export class TeacherTransactionsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: TeacherTransactionsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          TeacherTransactionEntity,
          TeacherTransactionDetailEntity,
          AcademicYearEntity,
          TeacherEntity,
          GroupEntity,
          SubjectEntity,
          PaymentStatusEntity,
        ])]
        : [],
      controllers: enabled ? [TeacherTransactionsController] : [],
      providers: enabled ? [TeacherTransactionsService] : [],
    };
  }
}
