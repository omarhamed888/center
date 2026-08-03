import { DynamicModule, Module } from '@nestjs/common';
import { FileManagerController } from './file-manager.controller';
import { FileManagerService } from './file-manager.service';

@Module({})
export class FileManagerModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: FileManagerModule,
      controllers: enabled ? [FileManagerController] : [],
      providers: enabled ? [FileManagerService] : [],
    };
  }
}
