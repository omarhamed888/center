import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentEntity } from '../../identity/entities/student.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import { GroupEntity } from '../groups/entities/group.entity';
import { GroupTranslationEntity } from '../groups/entities/group-translation.entity';
import { StudentGroupsController } from './student-groups.controller';
import { StudentGroupsService } from './student-groups.service';

@Module({})
export class StudentGroupsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: StudentGroupsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          StudentGroupEntity,
          GroupEntity,
          GroupTranslationEntity,
          StudentEntity,
          AcademicYearEntity,
        ])]
        : [],
      controllers: enabled ? [StudentGroupsController] : [],
      providers: enabled ? [StudentGroupsService] : [],
    };
  }
}
