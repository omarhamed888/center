import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DailyStudiesController } from './daily-studies.controller';
import { DailyStudiesService } from './daily-studies.service';
import { DailyStudyEntity } from './entities/daily-study.entity';
import { DailyStudyTranslationEntity } from './entities/daily-study-translation.entity';

@Module({})
export class DailyStudiesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: DailyStudiesModule,
      imports: enabled ? [TypeOrmModule.forFeature([DailyStudyEntity, DailyStudyTranslationEntity])] : [],
      controllers: enabled ? [DailyStudiesController] : [],
      providers: enabled ? [DailyStudiesService] : [],
    };
  }
}
