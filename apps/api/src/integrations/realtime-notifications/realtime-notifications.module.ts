import { DynamicModule, Global, Module } from '@nestjs/common';
import { RealtimeNotificationsService } from './realtime-notifications.service';

@Global()
@Module({})
export class RealtimeNotificationsModule {
  static register(): DynamicModule {
    return {
      module: RealtimeNotificationsModule,
      providers: [RealtimeNotificationsService],
      exports: [RealtimeNotificationsService],
    };
  }
}
