import {
  IsBoolean,
  IsBooleanString,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

/** Mirror config/translatable.php locales. */
export const LANGUAGE_CODES = ['ar', 'en', 'de'] as const;

export class CreateLanguageDto {
  @IsString()
  @IsIn([...LANGUAGE_CODES])
  code!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsBoolean()
  default!: boolean;

  @IsBoolean()
  rtl!: boolean;

  // Path-string only (binary upload deferred like people slices)
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(255)
  image?: string | null;
}

export class UpdateLanguageDto {
  @IsString()
  @IsIn([...LANGUAGE_CODES])
  locale!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsBoolean()
  default!: boolean;

  @IsBoolean()
  rtl!: boolean;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(255)
  image?: string | null;
}

export class ChangeLanguageActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class ChangeLanguageRtlDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class LanguageIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
