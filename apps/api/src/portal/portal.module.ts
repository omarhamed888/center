import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentEntity } from '../identity/entities/student.entity';
import { TeacherEntity } from '../identity/entities/teacher.entity';
import { NotificationEntity } from '../integrations/notifications/entities/notification.entity';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';

@Module({})
export class PortalModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: PortalModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([TeacherEntity, StudentEntity, NotificationEntity])]
        : [],
      controllers: enabled ? [PortalController] : [],
      providers: enabled ? [PortalService] : [],
    };
  }
}
