import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentEntity } from '../../identity/entities/student.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { BehaviorEntity } from '../../settings/behaviors/entities/behavior.entity';
import { BehaviorTranslationEntity } from '../../settings/behaviors/entities/behavior-translation.entity';
import { DailyStudyEntity } from '../../settings/daily-studies/entities/daily-study.entity';
import { DailyStudyTranslationEntity } from '../../settings/daily-studies/entities/daily-study-translation.entity';
import { HomeworkStatusEntity } from '../../settings/homework-statuses/entities/homework-status.entity';
import { HomeworkStatusTranslationEntity } from '../../settings/homework-statuses/entities/homework-status-translation.entity';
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
          HomeworkStatusEntity,
          HomeworkStatusTranslationEntity,
          BehaviorEntity,
          BehaviorTranslationEntity,
          DailyStudyEntity,
          DailyStudyTranslationEntity,
        ])]
        : [],
      controllers: enabled ? [GroupSessionsController] : [],
      providers: enabled ? [GroupSessionsService] : [],
    };
  }
}
