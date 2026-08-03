import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LanguageEntity } from '../languages/entities/language.entity';
import { SettingTranslationEntity } from './entities/setting-translation.entity';
import { SettingEntity } from './entities/setting.entity';
import { GeneralSettingsController } from './general-settings.controller';
import { GeneralSettingsService } from './general-settings.service';

@Module({})
export class GeneralSettingsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: GeneralSettingsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([SettingEntity, SettingTranslationEntity, LanguageEntity])]
        : [],
      controllers: enabled ? [GeneralSettingsController] : [],
      providers: enabled ? [GeneralSettingsService] : [],
    };
  }
}
