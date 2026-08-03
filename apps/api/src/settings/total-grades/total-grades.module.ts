import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GradeEntity } from '../grades/entities/grade.entity';
import { GradeTranslationEntity } from '../grades/entities/grade-translation.entity';
import { TotalGradeRatingEntity } from './entities/total-grade-rating.entity';
import { TotalGradeEntity } from './entities/total-grade.entity';
import { TotalGradesController } from './total-grades.controller';
import { TotalGradesService } from './total-grades.service';

@Module({})
export class TotalGradesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: TotalGradesModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          TotalGradeEntity,
          TotalGradeRatingEntity,
          GradeEntity,
          GradeTranslationEntity,
        ])]
        : [],
      controllers: enabled ? [TotalGradesController] : [],
      providers: enabled ? [TotalGradesService] : [],
    };
  }
}
