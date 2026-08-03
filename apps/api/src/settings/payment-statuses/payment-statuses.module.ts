import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentStatusesController } from './payment-statuses.controller';
import { PaymentStatusesService } from './payment-statuses.service';
import { PaymentStatusEntity } from './entities/payment-status.entity';
import { PaymentStatusTranslationEntity } from './entities/payment-status-translation.entity';

@Module({})
export class PaymentStatusesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: PaymentStatusesModule,
      imports: enabled ? [TypeOrmModule.forFeature([PaymentStatusEntity, PaymentStatusTranslationEntity])] : [],
      controllers: enabled ? [PaymentStatusesController] : [],
      providers: enabled ? [PaymentStatusesService] : [],
    };
  }
}
