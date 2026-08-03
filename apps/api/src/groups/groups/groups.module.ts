import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import { ClassroomEntity } from '../../settings/classrooms/entities/classroom.entity';
import { StudyClassEntity } from '../../settings/study-classes/entities/study-class.entity';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import { GroupEntity } from './entities/group.entity';
import { GroupTeacherSubjectEntity } from './entities/group-teacher-subject.entity';
import { GroupTranslationEntity } from './entities/group-translation.entity';
import { GroupsController } from './groups.controller';
import { GroupsService } from './groups.service';

@Module({})
export class GroupsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: GroupsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          GroupEntity,
          GroupTranslationEntity,
          GroupTeacherSubjectEntity,
          AcademicYearEntity,
          StudyClassEntity,
          ClassroomEntity,
          SubjectEntity,
          TeacherEntity,
          StudentGroupEntity,
        ])]
        : [],
      controllers: enabled ? [GroupsController] : [],
      providers: enabled ? [GroupsService] : [],
    };
  }
}
