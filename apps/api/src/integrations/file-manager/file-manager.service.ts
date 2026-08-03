import { Injectable } from '@nestjs/common';
import {
  PublicStorageService,
  type PublicStorageUpload,
} from '../../storage/public-storage.service';

@Injectable()
export class FileManagerService {
  constructor(private readonly storage: PublicStorageService) {}

  list(path?: string) {
    return this.storage.list(path ?? '');
  }

  createDirectory(path: string) {
    return this.storage.createDirectory(path);
  }

  upload(path: string | undefined, file: PublicStorageUpload) {
    return this.storage.storeManagedFile(path ?? '', file);
  }

  download(path: string) {
    return this.storage.readManagedFile(path);
  }

  move(sourcePath: string, targetPath: string) {
    return this.storage.move(sourcePath, targetPath);
  }

  remove(path: string) {
    return this.storage.removeManagedPath(path);
  }
}
