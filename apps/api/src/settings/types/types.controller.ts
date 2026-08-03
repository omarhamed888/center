import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { TypesService } from './types.service';
import {
  ChangeTypeActiveDto,
  CreateTypeDto,
  TypeIdParamDto,
  UpdateTypeDto,
} from './dto/type.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/types')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class TypesController {
  constructor(private readonly types: TypesService) {}

  @Get()
  @AuthorizationCell('settings.types', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.types.list(query);
  }

  @Post()
  @AuthorizationCell('settings.types', 'create')
  create(@Body() body: CreateTypeDto) {
    return this.types.create(body.name);
  }

  @Put(':id')
  @AuthorizationCell('settings.types', 'update')
  update(@Param() params: TypeIdParamDto, @Body() body: UpdateTypeDto) {
    return this.types.update(params.id, body.locale, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.types', 'delete')
  async remove(@Param() params: TypeIdParamDto): Promise<void> {
    await this.types.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.types', 'update')
  changeActive(@Body() body: ChangeTypeActiveDto) {
    return this.types.changeActive(body.id, body.value);
  }
}
