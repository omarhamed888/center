import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExamEnrollmentEntity } from '../../exams/exam-enrollments/entities/exam-enrollment.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { PeopleDirectoryReportsController } from './people-directory.controller';
import { PeopleDirectoryReportsService } from './people-directory.service';

@Module({})
export class PeopleDirectoryReportsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: PeopleDirectoryReportsModule,
      imports: enabled
        ? [
            TypeOrmModule.forFeature([
              StudentEntity,
              TeacherEntity,
              StudentGroupEntity,
              ExamEnrollmentEntity,
            ]),
          ]
        : [],
      controllers: enabled ? [PeopleDirectoryReportsController] : [],
      providers: enabled ? [PeopleDirectoryReportsService] : [],
    };
  }
}
