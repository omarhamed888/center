import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  CreateTotalGradeDto,
  TotalGradeIdParamDto,
  UpdateTotalGradeDto,
} from './dto/total-grade.dto';
import { TotalGradesService } from './total-grades.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/total-grades')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class TotalGradesController {
  constructor(private readonly totalGrades: TotalGradesService) {}

  @Get()
  @AuthorizationCell('settings.total-grades', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.totalGrades.list(query);
  }

  @Post()
  @AuthorizationCell('settings.total-grades', 'create')
  create(@Body() body: CreateTotalGradeDto) {
    return this.totalGrades.create(body.final_grade, body.grading_type, body.ratings);
  }

  @Put(':id')
  @AuthorizationCell('settings.total-grades', 'update')
  update(@Param() params: TotalGradeIdParamDto, @Body() body: UpdateTotalGradeDto) {
    return this.totalGrades.update(params.id, body.final_grade, body.grading_type, body.ratings);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.total-grades', 'delete')
  async remove(@Param() params: TotalGradeIdParamDto): Promise<void> {
    await this.totalGrades.remove(params.id);
  }
}
