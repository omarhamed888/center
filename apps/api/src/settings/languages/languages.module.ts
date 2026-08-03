import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LanguageTranslationEntity } from './entities/language-translation.entity';
import { LanguageEntity } from './entities/language.entity';
import { LanguagesController } from './languages.controller';
import { LanguagesService } from './languages.service';

@Module({})
export class LanguagesModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: LanguagesModule,
      imports: enabled ? [TypeOrmModule.forFeature([LanguageEntity, LanguageTranslationEntity])] : [],
      controllers: enabled ? [LanguagesController] : [],
      providers: enabled ? [LanguagesService] : [],
    };
  }
}
