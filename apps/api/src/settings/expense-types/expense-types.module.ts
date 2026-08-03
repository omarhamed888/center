import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExpenseTypesController } from './expense-types.controller';
import { ExpenseTypesService } from './expense-types.service';
import { ExpenseTypeEntity } from './entities/expense-type.entity';
import { ExpenseTypeTranslationEntity } from './entities/expense-type-translation.entity';

@Module({})
export class ExpenseTypesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: ExpenseTypesModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([ExpenseTypeEntity, ExpenseTypeTranslationEntity])]
        : [],
      controllers: enabled ? [ExpenseTypesController] : [],
      providers: enabled ? [ExpenseTypesService] : [],
    };
  }
}
