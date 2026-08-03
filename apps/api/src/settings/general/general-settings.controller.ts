import { Body, Controller, Get, Patch, Put, Query, UseGuards } from '@nestjs/common';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { UpdateGeneralSettingsDto } from './dto/general-settings.dto';
import { GeneralSettingsService } from './general-settings.service';

class GeneralSettingsQueryDto {
  @IsOptional()
  @IsString()
  @IsIn(['ar', 'en', 'de'])
  locale?: string;
}

@Controller('settings/general')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class GeneralSettingsController {
  constructor(private readonly generalSettings: GeneralSettingsService) {}

  @Get()
  @AuthorizationCell('settings.general', 'view')
  get(@Query() query: GeneralSettingsQueryDto) {
    return this.generalSettings.getPublicSettings(query.locale ?? 'ar');
  }

  @Put()
  @AuthorizationCell('settings.general', 'update')
  put(@Body() body: UpdateGeneralSettingsDto) {
    return this.generalSettings.update(body);
  }

  @Patch()
  @AuthorizationCell('settings.general', 'update')
  patch(@Body() body: UpdateGeneralSettingsDto) {
    return this.generalSettings.update(body);
  }
}
