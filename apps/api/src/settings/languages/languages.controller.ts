import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  ChangeLanguageActiveDto,
  ChangeLanguageRtlDto,
  CreateLanguageDto,
  LanguageIdParamDto,
  UpdateLanguageDto,
} from './dto/language.dto';
import { LanguagesService } from './languages.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/languages')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class LanguagesController {
  constructor(private readonly languages: LanguagesService) {}

  @Get()
  @AuthorizationCell('settings.languages', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.languages.list(query);
  }

  @Post()
  @AuthorizationCell('settings.languages', 'create')
  create(@Body() body: CreateLanguageDto) {
    return this.languages.create(body);
  }

  @Put(':id')
  @AuthorizationCell('settings.languages', 'update')
  update(@Param() params: LanguageIdParamDto, @Body() body: UpdateLanguageDto) {
    return this.languages.update(params.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.languages', 'delete')
  async remove(@Param() params: LanguageIdParamDto): Promise<void> {
    await this.languages.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.languages', 'update')
  changeActive(@Body() body: ChangeLanguageActiveDto) {
    return this.languages.changeActive(body.id, body.value);
  }

  @Post('change-rtl')
  @HttpCode(200)
  @AuthorizationCell('settings.languages', 'update')
  changeRtl(@Body() body: ChangeLanguageRtlDto) {
    return this.languages.changeRtl(body.id, body.value);
  }
}
