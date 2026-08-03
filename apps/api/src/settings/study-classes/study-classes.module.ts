import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudyClassesController } from './study-classes.controller';
import { StudyClassesService } from './study-classes.service';
import { StudyClassEntity } from './entities/study-class.entity';
import { StudyClassTranslationEntity } from './entities/study-class-translation.entity';

@Module({})
export class StudyClassesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: StudyClassesModule,
      imports: enabled ? [TypeOrmModule.forFeature([StudyClassEntity, StudyClassTranslationEntity])] : [],
      controllers: enabled ? [StudyClassesController] : [],
      providers: enabled ? [StudyClassesService] : [],
    };
  }
}
