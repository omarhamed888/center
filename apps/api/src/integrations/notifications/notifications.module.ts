import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationEntity } from './entities/notification.entity';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({})
export class NotificationsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: NotificationsModule,
      imports: enabled ? [TypeOrmModule.forFeature([NotificationEntity])] : [],
      controllers: enabled ? [NotificationsController] : [],
      providers: enabled ? [NotificationsService] : [],
    };
  }
}
