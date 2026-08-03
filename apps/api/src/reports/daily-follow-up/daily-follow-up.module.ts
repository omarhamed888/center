import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DailyFollowUpEntity } from '../../groups/group-sessions/entities/daily-follow-up.entity';
import { DailyFollowUpReportController } from './daily-follow-up.controller';
import { DailyFollowUpReportService } from './daily-follow-up.service';

@Module({})
export class DailyFollowUpReportModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: DailyFollowUpReportModule,
      imports: enabled ? [TypeOrmModule.forFeature([DailyFollowUpEntity])] : [],
      controllers: enabled ? [DailyFollowUpReportController] : [],
      providers: enabled ? [DailyFollowUpReportService] : [],
    };
  }
}
