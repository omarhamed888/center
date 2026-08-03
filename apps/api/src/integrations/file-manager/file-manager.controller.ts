import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { attachmentDisposition, MAX_PUBLIC_UPLOAD_BYTES } from '../../storage/public-storage.service';
import {
  CreateFileManagerDirectoryDto,
  FileManagerListQueryDto,
  FileManagerPathQueryDto,
  MoveFileManagerPathDto,
} from './dto/file-manager.dto';
import { FileManagerService } from './file-manager.service';

@Controller('integrations/file-manager')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class FileManagerController {
  constructor(private readonly fileManager: FileManagerService) {}

  @Get()
  @AuthorizationCell('integrations.file-manager', 'view')
  list(@Query() query: FileManagerListQueryDto) {
    return this.fileManager.list(query.path);
  }

  @Get('file')
  @AuthorizationCell('integrations.file-manager', 'view')
  async download(@Query() query: FileManagerPathQueryDto): Promise<StreamableFile> {
    const file = await this.fileManager.download(query.path);
    return new StreamableFile(file.stream, {
      type: file.contentType,
      disposition: attachmentDisposition(file.filename),
      length: file.size,
    });
  }

  @Post('directories')
  @AuthorizationCell('integrations.file-manager', 'create')
  createDirectory(@Body() body: CreateFileManagerDirectoryDto) {
    return this.fileManager.createDirectory(body.path);
  }

  @Post('upload')
  @AuthorizationCell('integrations.file-manager', 'create')
  @UseInterceptors(FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: MAX_PUBLIC_UPLOAD_BYTES, files: 1 },
  }))
  upload(
    @Query() query: FileManagerListQueryDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) throw new BadRequestException('file is required.');
    return this.fileManager.upload(query.path, file);
  }

  @Put('move')
  @AuthorizationCell('integrations.file-manager', 'update')
  move(@Body() body: MoveFileManagerPathDto) {
    return this.fileManager.move(body.source_path, body.target_path);
  }

  @Delete()
  @HttpCode(204)
  @AuthorizationCell('integrations.file-manager', 'delete')
  async remove(@Query() query: FileManagerPathQueryDto): Promise<void> {
    await this.fileManager.remove(query.path);
  }
}
