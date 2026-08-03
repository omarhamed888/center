import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { ExamGradeTestIdParamDto, UpsertExamGradesDto } from './dto/exam-grade.dto';
import { ExamGradesService } from './exam-grades.service';

const MAX_EXCEL_BYTES = 2 * 1024 * 1024;

@Controller('exams/exam-grades')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class ExamGradesController {
  constructor(private readonly examGrades: ExamGradesService) {}

  @Get()
  @AuthorizationCell('exams.exam-grades', 'view')
  list() {
    return this.examGrades.list();
  }

  @Post('import')
  @AuthorizationCell('exams.exam-grades', 'update')
  @UseInterceptors(FileInterceptor('excel_file', {
    storage: memoryStorage(),
    limits: { fileSize: MAX_EXCEL_BYTES, files: 1 },
  }))
  importExcel(@UploadedFile() file?: Express.Multer.File) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('excel_file is required.');
    }
    const name = (file.originalname ?? '').toLowerCase();
    if (!name.endsWith('.xlsx') && !name.endsWith('.xls')) {
      throw new BadRequestException('excel_file must be an xls or xlsx file.');
    }
    return this.examGrades.importFromExcel(file.buffer);
  }

  @Get(':testId')
  @AuthorizationCell('exams.exam-grades', 'view')
  show(@Param() params: ExamGradeTestIdParamDto) {
    return this.examGrades.show(params.testId);
  }

  @Put(':testId')
  @AuthorizationCell('exams.exam-grades', 'update')
  upsert(@Param() params: ExamGradeTestIdParamDto, @Body() body: UpsertExamGradesDto) {
    return this.examGrades.upsert(params.testId, body);
  }
}
