import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AcademicYearsController } from './academic-years.controller';
import { AcademicYearsService } from './academic-years.service';
import { AcademicYearEntity } from './entities/academic-year.entity';
import { AcademicYearTranslationEntity } from './entities/academic-year-translation.entity';

@Module({})
export class AcademicYearsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: AcademicYearsModule,
      imports: enabled ? [TypeOrmModule.forFeature([AcademicYearEntity, AcademicYearTranslationEntity])] : [],
      controllers: enabled ? [AcademicYearsController] : [],
      providers: enabled ? [AcademicYearsService] : [],
    };
  }
}
