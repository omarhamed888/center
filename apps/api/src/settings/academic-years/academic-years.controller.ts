import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { AcademicYearsService } from './academic-years.service';
import {
  AcademicYearIdParamDto,
  ChangeAcademicYearActiveDto,
  CreateAcademicYearDto,
  UpdateAcademicYearDto,
} from './dto/academic-year.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/academic-years')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class AcademicYearsController {
  constructor(private readonly academicYears: AcademicYearsService) {}

  @Get()
  @AuthorizationCell('settings.academic-years', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.academicYears.list(query);
  }

  @Post()
  @AuthorizationCell('settings.academic-years', 'create')
  create(@Body() body: CreateAcademicYearDto) {
    return this.academicYears.create(body.name, body.start_date, body.end_date);
  }

  @Put(':id')
  @AuthorizationCell('settings.academic-years', 'update')
  update(@Param() params: AcademicYearIdParamDto, @Body() body: UpdateAcademicYearDto) {
    return this.academicYears.update(params.id, body.locale, body.name, body.start_date, body.end_date);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.academic-years', 'delete')
  async remove(@Param() params: AcademicYearIdParamDto): Promise<void> {
    await this.academicYears.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.academic-years', 'update')
  changeActive(@Body() body: ChangeAcademicYearActiveDto) {
    return this.academicYears.changeActive(body.id, body.value);
  }
}
