import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubjectsController } from './subjects.controller';
import { SubjectsService } from './subjects.service';
import { SubjectEntity } from './entities/subject.entity';
import { SubjectTranslationEntity } from './entities/subject-translation.entity';

@Module({})
export class SubjectsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: SubjectsModule,
      imports: enabled ? [TypeOrmModule.forFeature([SubjectEntity, SubjectTranslationEntity])] : [],
      controllers: enabled ? [SubjectsController] : [],
      providers: enabled ? [SubjectsService] : [],
    };
  }
}
