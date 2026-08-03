import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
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

@Controller('exams/exam-enrollments')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class ExamEnrollmentsController {
  constructor(private readonly examEnrollments: ExamEnrollmentsService) {}

  @Get()
  @AuthorizationCell('exams.exam-enrollments', 'view')
  list() {
    return this.examEnrollments.list();
  }

  @Get(':id/download')
  @AuthorizationCell('exams.exam-enrollments', 'view')
  downloadMetadata(@Param() params: ExamEnrollmentIdParamDto) {
    return this.examEnrollments.getImageDownloadMetadata(params.id);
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
