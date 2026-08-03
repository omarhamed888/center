import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';
import { DepartmentEntity } from './entities/department.entity';
import { DepartmentTranslationEntity } from './entities/department-translation.entity';

@Module({})
export class DepartmentsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: DepartmentsModule,
      imports: enabled ? [TypeOrmModule.forFeature([DepartmentEntity, DepartmentTranslationEntity])] : [],
      controllers: enabled ? [DepartmentsController] : [],
      providers: enabled ? [DepartmentsService] : [],
    };
  }
}
