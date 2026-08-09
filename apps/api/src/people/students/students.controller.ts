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
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { AuthenticatedSession } from '../../auth/auth.service';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  ChangeStudentActiveDto,
  CreateStudentDto,
  StudentIdParamDto,
  UpdateStudentDto,
} from './dto/student.dto';
import { SetStudentPasswordDto } from './dto/set-student-password.dto';
import { StudentsService } from './students.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

type AuthedRequest = { authSession?: AuthenticatedSession };

const MAX_EXCEL_BYTES = 2 * 1024 * 1024;

@Controller('people/students')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get()
  @AuthorizationCell('people.students', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.students.list(query);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('people.students', 'update')
  changeActive(@Body() body: ChangeStudentActiveDto, @Req() req: AuthedRequest) {
    return this.students.changeActive(body.id, body.value, req.authSession);
  }

  @Post('import')
  @AuthorizationCell('people.students', 'create')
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
    return this.students.importFromExcel(file.buffer);
  }

  @Get('options/roles')
  @AuthorizationCell('people.students', 'view')
  roleOptions() {
    return this.students.listRoleOptions();
  }

  @Get('options/payment-statuses')
  @AuthorizationCell('people.students', 'view')
  paymentStatusOptions() {
    return this.students.listPaymentStatusOptions();
  }

  @Get(':id')
  @AuthorizationCell('people.students', 'view')
  show(@Param() params: StudentIdParamDto) {
    return this.students.show(params.id);
  }

  @Post()
  @AuthorizationCell('people.students', 'create')
  create(@Body() body: CreateStudentDto) {
    return this.students.create(body);
  }

  @Put(':id')
  @AuthorizationCell('people.students', 'update')
  update(@Param() params: StudentIdParamDto, @Body() body: UpdateStudentDto) {
    return this.students.update(params.id, body);
  }

  @Post(':id/set-password')
  @HttpCode(200)
  @AuthorizationCell('people.students', 'update')
  setPassword(@Param() params: StudentIdParamDto, @Body() body: SetStudentPasswordDto) {
    return this.students.setPassword(params.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('people.students', 'delete')
  async remove(@Param() params: StudentIdParamDto, @Req() req: AuthedRequest): Promise<void> {
    await this.students.remove(params.id, req.authSession);
  }
}
