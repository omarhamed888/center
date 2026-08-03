import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TypesController } from './types.controller';
import { TypesService } from './types.service';
import { TypeEntity } from './entities/type.entity';
import { TypeTranslationEntity } from './entities/type-translation.entity';

@Module({})
export class TypesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: TypesModule,
      imports: enabled ? [TypeOrmModule.forFeature([TypeEntity, TypeTranslationEntity])] : [],
      controllers: enabled ? [TypesController] : [],
      providers: enabled ? [TypesService] : [],
    };
  }
}
