import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import { GroupEntity } from '../groups/entities/group.entity';
import { GroupScheduleEntity } from './entities/group-schedule.entity';
import { GroupSchedulesController } from './group-schedules.controller';
import { GroupSchedulesService } from './group-schedules.service';

@Module({})
export class GroupSchedulesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: GroupSchedulesModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          GroupScheduleEntity,
          GroupEntity,
          SubjectEntity,
        ])]
        : [],
      controllers: enabled ? [GroupSchedulesController] : [],
      providers: enabled ? [GroupSchedulesService] : [],
    };
  }
}
