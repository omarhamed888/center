import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { DepartmentsService } from './departments.service';
import {
  ChangeDepartmentActiveDto,
  CreateDepartmentDto,
  DepartmentIdParamDto,
  UpdateDepartmentDto,
} from './dto/department.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/departments')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @Get()
  @AuthorizationCell('settings.departments', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.departments.list(query);
  }

  @Post()
  @AuthorizationCell('settings.departments', 'create')
  create(@Body() body: CreateDepartmentDto) {
    return this.departments.create(body.name);
  }

  @Put(':id')
  @AuthorizationCell('settings.departments', 'update')
  update(@Param() params: DepartmentIdParamDto, @Body() body: UpdateDepartmentDto) {
    return this.departments.update(params.id, body.locale, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.departments', 'delete')
  async remove(@Param() params: DepartmentIdParamDto): Promise<void> {
    await this.departments.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.departments', 'update')
  changeActive(@Body() body: ChangeDepartmentActiveDto) {
    return this.departments.changeActive(body.id, body.value);
  }
}
