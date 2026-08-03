import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GradesController } from './grades.controller';
import { GradesService } from './grades.service';
import { GradeEntity } from './entities/grade.entity';
import { GradeTranslationEntity } from './entities/grade-translation.entity';

@Module({})
export class GradesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: GradesModule,
      imports: enabled ? [TypeOrmModule.forFeature([GradeEntity, GradeTranslationEntity])] : [],
      controllers: enabled ? [GradesController] : [],
      providers: enabled ? [GradesService] : [],
    };
  }
}
