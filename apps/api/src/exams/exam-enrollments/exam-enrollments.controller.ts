import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Query,
} from '@nestjs/common';
import type { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  CreateExamEnrollmentDto,
  ExamEnrollmentIdParamDto,
  UpdateExamEnrollmentDto,
} from './dto/exam-enrollment.dto';
import { ExamEnrollmentsService } from './exam-enrollments.service';
import { requiredOperationalAuditContext, type OperationalAuditRequest } from '../../operational-audit/operational-audit.context';
import { attachmentDisposition, MAX_PUBLIC_UPLOAD_BYTES } from '../../storage/public-storage.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('exams/exam-enrollments')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class ExamEnrollmentsController {
  constructor(private readonly examEnrollments: ExamEnrollmentsService) {}

  @Get()
  @AuthorizationCell('exams.exam-enrollments', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.examEnrollments.list(query);
  }

  @Get(':id/download')
  @AuthorizationCell('exams.exam-enrollments', 'view')
  downloadMetadata(@Param() params: ExamEnrollmentIdParamDto) {
    return this.examEnrollments.getImageDownloadMetadata(params.id);
  }

  @Get(':id/file')
  @AuthorizationCell('exams.exam-enrollments', 'view')
  async downloadFile(@Param() params: ExamEnrollmentIdParamDto): Promise<StreamableFile> {
    const file = await this.examEnrollments.getImageFile(params.id);
    return new StreamableFile(file.stream, {
      type: file.contentType,
      disposition: attachmentDisposition(file.filename),
      length: file.size,
    });
  }

  @Post(':id/file')
  @AuthorizationCell('exams.exam-enrollments', 'update')
  @UseInterceptors(FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: MAX_PUBLIC_UPLOAD_BYTES, files: 1 },
  }))
  uploadFile(
    @Req() request: Request,
    @Param() params: ExamEnrollmentIdParamDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) throw new BadRequestException('file is required.');
    return this.examEnrollments.uploadImage(
      params.id,
      file,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Delete(':id/file')
  @HttpCode(204)
  @AuthorizationCell('exams.exam-enrollments', 'update')
  async removeFile(@Req() request: Request, @Param() params: ExamEnrollmentIdParamDto): Promise<void> {
    await this.examEnrollments.removeImage(
      params.id,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Get(':id')
  @AuthorizationCell('exams.exam-enrollments', 'view')
  show(@Param() params: ExamEnrollmentIdParamDto) {
    return this.examEnrollments.show(params.id);
  }

  @Post()
  @AuthorizationCell('exams.exam-enrollments', 'create')
  create(@Req() request: Request, @Body() body: CreateExamEnrollmentDto) {
    return this.examEnrollments.create(
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Put(':id')
  @AuthorizationCell('exams.exam-enrollments', 'update')
  update(@Req() request: Request, @Param() params: ExamEnrollmentIdParamDto, @Body() body: UpdateExamEnrollmentDto) {
    return this.examEnrollments.update(
      params.id,
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('exams.exam-enrollments', 'delete')
  async remove(@Req() request: Request, @Param() params: ExamEnrollmentIdParamDto): Promise<void> {
    await this.examEnrollments.remove(
      params.id,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }
}
