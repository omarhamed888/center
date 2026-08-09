import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExpenseTypeEntity } from '../../settings/expense-types/entities/expense-type.entity';
import { ExpenseTypeTranslationEntity } from '../../settings/expense-types/entities/expense-type-translation.entity';
import { FinanceEntity } from './entities/finance.entity';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';

@Module({})
export class ExpensesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: ExpensesModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([FinanceEntity, ExpenseTypeEntity, ExpenseTypeTranslationEntity])]
        : [],
      controllers: enabled ? [ExpensesController] : [],
      providers: enabled ? [ExpensesService] : [],
    };
  }
}
