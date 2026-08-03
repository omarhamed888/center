import { Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNumberString,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const LOCALES = ['ar', 'en', 'de'] as const;
const MAIL_ENCRYPTIONS = ['ssl', 'tls'] as const;

function touchesSiteText(body: {
  site_name?: string;
  site_description?: string;
  site_keywords?: string;
}): boolean {
  return body.site_name !== undefined
    || body.site_description !== undefined
    || body.site_keywords !== undefined;
}

/** Nested SMTP public fields + optional write-only mail_password (never returned). */
export class UpdateSmtpSettingsDto {
  @IsString()
  @MinLength(1)
  mail_host!: string;

  /** Laravel SmtpSettingsRequest: required|numeric (stored as string in JSON). */
  @IsNumberString()
  mail_port!: string;

  @IsString()
  @IsEmail()
  mail_useremail!: string;

  @IsString()
  @IsIn(MAIL_ENCRYPTIONS)
  mail_encryption!: 'ssl' | 'tls';

  /**
   * Write-only. Laravel encrypts before store; Nest stores when provided and
   * never returns/logs the clear value (omit from responses forever).
   */
  @IsOptional()
  @IsString()
  @MinLength(1)
  mail_password?: string;
}

/** Nested Firebase public fields + optional write-only api_key (never returned). */
export class UpdateFirebaseSettingsDto {
  @IsString()
  @MinLength(1)
  project_id!: string;

  /** Laravel FirebaseSettingsRequest: required|numeric. */
  @IsNumberString()
  sender_id!: string;

  @IsString()
  @MinLength(1)
  app_id!: string;

  /**
   * Write-only. Laravel stores in JSON; Nest accepts optional update and never
   * returns/logs the clear value.
   */
  @IsOptional()
  @IsString()
  @MinLength(1)
  api_key?: string;
}

/**
 * Combined PATCH/PUT body for site + SMTP + Firebase.
 * Site text fields mirror GeneralSettingsRequest (required together when any site_* text is sent).
 * Image fields are path strings only (binary upload deferred).
 */
export class UpdateGeneralSettingsDto {
  /** Required — mirrors GeneralSettingsRequest locale + exists:languages,code. */
  @IsString()
  @IsIn(LOCALES)
  locale!: string;

  @ValidateIf((body: UpdateGeneralSettingsDto) => touchesSiteText(body))
  @IsString()
  @MinLength(1)
  site_name?: string;

  @ValidateIf((body: UpdateGeneralSettingsDto) => touchesSiteText(body))
  @IsString()
  @MinLength(1)
  site_description?: string;

  @ValidateIf((body: UpdateGeneralSettingsDto) => touchesSiteText(body))
  @IsString()
  @MinLength(1)
  site_keywords?: string;

  /** Path string only — Laravel accepts file|image; Nest defers binary upload. */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  site_logo?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  site_icon?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  site_background_image?: string | null;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => UpdateSmtpSettingsDto)
  smtp?: UpdateSmtpSettingsDto;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => UpdateFirebaseSettingsDto)
  firebase?: UpdateFirebaseSettingsDto;
}
