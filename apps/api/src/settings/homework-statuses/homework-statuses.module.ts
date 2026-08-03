import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HomeworkStatusesController } from './homework-statuses.controller';
import { HomeworkStatusesService } from './homework-statuses.service';
import { HomeworkStatusEntity } from './entities/homework-status.entity';
import { HomeworkStatusTranslationEntity } from './entities/homework-status-translation.entity';

@Module({})
export class HomeworkStatusesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: HomeworkStatusesModule,
      imports: enabled ? [TypeOrmModule.forFeature([HomeworkStatusEntity, HomeworkStatusTranslationEntity])] : [],
      controllers: enabled ? [HomeworkStatusesController] : [],
      providers: enabled ? [HomeworkStatusesService] : [],
    };
  }
}
