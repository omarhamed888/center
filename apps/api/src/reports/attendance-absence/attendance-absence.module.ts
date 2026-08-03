import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroupSessionEntity } from '../../groups/group-sessions/entities/group-session.entity';
import { StudentAttendanceEntity } from '../../groups/group-sessions/entities/student-attendance.entity';
import { AttendanceAbsenceController } from './attendance-absence.controller';
import { AttendanceAbsenceService } from './attendance-absence.service';

@Module({})
export class AttendanceAbsenceModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: AttendanceAbsenceModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([StudentAttendanceEntity, GroupSessionEntity])]
        : [],
      controllers: enabled ? [AttendanceAbsenceController] : [],
      providers: enabled ? [AttendanceAbsenceService] : [],
    };
  }
}
