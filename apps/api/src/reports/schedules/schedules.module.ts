import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroupScheduleEntity } from '../../groups/group-schedules/entities/group-schedule.entity';
import { SchedulesReportController } from './schedules.controller';
import { SchedulesReportService } from './schedules.service';

@Module({})
export class SchedulesReportModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: SchedulesReportModule,
      imports: enabled ? [TypeOrmModule.forFeature([GroupScheduleEntity])] : [],
      controllers: enabled ? [SchedulesReportController] : [],
      providers: enabled ? [SchedulesReportService] : [],
    };
  }
}
