import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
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
}
