import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BehaviorsController } from './behaviors.controller';
import { BehaviorsService } from './behaviors.service';
import { BehaviorEntity } from './entities/behavior.entity';
import { BehaviorTranslationEntity } from './entities/behavior-translation.entity';

@Module({})
export class BehaviorsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: BehaviorsModule,
      imports: enabled ? [TypeOrmModule.forFeature([BehaviorEntity, BehaviorTranslationEntity])] : [],
      controllers: enabled ? [BehaviorsController] : [],
      providers: enabled ? [BehaviorsService] : [],
    };
  }
}
