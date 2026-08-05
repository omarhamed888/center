import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FinanceEntity } from '../../financials/expenses/entities/finance.entity';
import { CenterExpensesController } from './center-expenses.controller';
import { CenterExpensesService } from './center-expenses.service';

@Module({})
export class CenterExpensesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: CenterExpensesModule,
      imports: enabled ? [TypeOrmModule.forFeature([FinanceEntity])] : [],
      controllers: enabled ? [CenterExpensesController] : [],
      providers: enabled ? [CenterExpensesService] : [],
    };
  }
}
