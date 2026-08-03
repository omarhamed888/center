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
  Query,
} from '@nestjs/common';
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
import { StudentsService } from './students.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

type AuthedRequest = { authSession?: AuthenticatedSession };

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

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('people.students', 'delete')
  async remove(@Param() params: StudentIdParamDto, @Req() req: AuthedRequest): Promise<void> {
    await this.students.remove(params.id, req.authSession);
  }
}
