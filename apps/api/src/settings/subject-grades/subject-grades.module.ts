import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubjectEntity } from '../subjects/entities/subject.entity';
import { SubjectTranslationEntity } from '../subjects/entities/subject-translation.entity';
import { SubjectGradeTranslationEntity } from './entities/subject-grade-translation.entity';
import { SubjectGradeEntity } from './entities/subject-grade.entity';
import { SubjectGradesController } from './subject-grades.controller';
import { SubjectGradesService } from './subject-grades.service';

@Module({})
export class SubjectGradesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: SubjectGradesModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          SubjectGradeEntity,
          SubjectGradeTranslationEntity,
          SubjectEntity,
          SubjectTranslationEntity,
        ])]
        : [],
      controllers: enabled ? [SubjectGradesController] : [],
      providers: enabled ? [SubjectGradesService] : [],
    };
  }
}
