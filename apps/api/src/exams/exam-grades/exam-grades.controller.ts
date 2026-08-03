import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Body,
  Query,
} from '@nestjs/common';
import type { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { ExamGradeTestIdParamDto, UpsertExamGradesDto } from './dto/exam-grade.dto';
import { ExamGradesService } from './exam-grades.service';
import { requiredOperationalAuditContext, type OperationalAuditRequest } from '../../operational-audit/operational-audit.context';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

const MAX_EXCEL_BYTES = 2 * 1024 * 1024;

@Controller('exams/exam-grades')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class ExamGradesController {
  constructor(private readonly examGrades: ExamGradesService) {}

  @Get()
  @AuthorizationCell('exams.exam-grades', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.examGrades.list(query);
  }

  @Post('import')
  @AuthorizationCell('exams.exam-grades', 'update')
  @UseInterceptors(FileInterceptor('excel_file', {
    storage: memoryStorage(),
    limits: { fileSize: MAX_EXCEL_BYTES, files: 1 },
  }))
  importExcel(@Req() request: Request, @UploadedFile() file?: Express.Multer.File) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('excel_file is required.');
    }
    const name = (file.originalname ?? '').toLowerCase();
    if (!name.endsWith('.xlsx') && !name.endsWith('.xls')) {
      throw new BadRequestException('excel_file must be an xls or xlsx file.');
    }
    return this.examGrades.importFromExcel(
      file.buffer,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Get(':testId/download')
  @AuthorizationCell('exams.exam-grades', 'view')
  @Header('Cache-Control', 'no-store')
  async download(@Param() params: ExamGradeTestIdParamDto): Promise<StreamableFile> {
    const file = await this.examGrades.downloadExcel(params.testId);
    return new StreamableFile(file.buffer, {
      type: file.contentType,
      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  @Get(':testId')
  @AuthorizationCell('exams.exam-grades', 'view')
  show(@Param() params: ExamGradeTestIdParamDto) {
    return this.examGrades.show(params.testId);
  }

  @Put(':testId')
  @AuthorizationCell('exams.exam-grades', 'update')
  upsert(@Req() request: Request, @Param() params: ExamGradeTestIdParamDto, @Body() body: UpsertExamGradesDto) {
    return this.examGrades.upsert(
      params.testId,
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Delete(':testId')
  @HttpCode(204)
  @AuthorizationCell('exams.exam-grades', 'delete')
  async remove(@Req() request: Request, @Param() params: ExamGradeTestIdParamDto): Promise<void> {
    await this.examGrades.remove(
      params.testId,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }
}
