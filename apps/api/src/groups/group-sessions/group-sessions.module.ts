import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentEntity } from '../../identity/entities/student.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import { GroupEntity } from '../groups/entities/group.entity';
import { DailyFollowUpEntity } from './entities/daily-follow-up.entity';
import { GroupSessionEntity } from './entities/group-session.entity';
import { StudentAttendanceEntity } from './entities/student-attendance.entity';
import { GroupSessionsController } from './group-sessions.controller';
import { GroupSessionsService } from './group-sessions.service';

@Module({})
export class GroupSessionsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: GroupSessionsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          GroupSessionEntity,
          StudentAttendanceEntity,
          DailyFollowUpEntity,
          GroupEntity,
          SubjectEntity,
          StudentGroupEntity,
          StudentEntity,
        ])]
        : [],
      controllers: enabled ? [GroupSessionsController] : [],
      providers: enabled ? [GroupSessionsService] : [],
    };
  }
}
