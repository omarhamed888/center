import { Global, Module } from '@nestjs/common';
import { PublicStorageService } from './public-storage.service';

@Global()
@Module({
  providers: [PublicStorageService],
  exports: [PublicStorageService],
})
export class PublicStorageModule {}
