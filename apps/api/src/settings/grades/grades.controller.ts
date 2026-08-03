import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { GradesService } from './grades.service';
import {
  ChangeGradeActiveDto,
  CreateGradeDto,
  GradeIdParamDto,
  UpdateGradeDto,
} from './dto/grade.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/grades')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class GradesController {
  constructor(private readonly grades: GradesService) {}

  @Get()
  @AuthorizationCell('settings.grades', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.grades.list(query);
  }

  @Post()
  @AuthorizationCell('settings.grades', 'create')
  create(@Body() body: CreateGradeDto) {
    return this.grades.create(body.name, body.color);
  }

  @Put(':id')
  @AuthorizationCell('settings.grades', 'update')
  update(@Param() params: GradeIdParamDto, @Body() body: UpdateGradeDto) {
    return this.grades.update(params.id, body.locale, body.name, body.color);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.grades', 'delete')
  async remove(@Param() params: GradeIdParamDto): Promise<void> {
    await this.grades.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.grades', 'update')
  changeActive(@Body() body: ChangeGradeActiveDto) {
    return this.grades.changeActive(body.id, body.value);
  }
}
