import {
  IsBooleanString,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

const egyptianMobile = /^01\d{9}$/;

export class CreateAdminDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  user_name!: string;

  @IsString()
  @Matches(egyptianMobile)
  phone!: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @Matches(/^\d{14}$/)
  national_id?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsEmail()
  @MaxLength(255)
  email?: string | null;

  // Mirror Laravel AdminRequest create: required|string|confirmed|Password::defaults()
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password_confirmation!: string;

  // Spatie role name for guard admin (Laravel form value="{{$role->name}}")
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  role!: string;

  // Path-only storage this slice; binary upload deferred to Phase 7.7
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @MaxLength(255)
  image?: string | null;
}

export class UpdateAdminDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  user_name!: string;

  @IsString()
  @Matches(egyptianMobile)
  phone!: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @Matches(/^\d{14}$/)
  national_id?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsEmail()
  @MaxLength(255)
  email?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password?: string | null;

  @IsOptional()
  @ValidateIf((o) => o.password !== null && o.password !== undefined && o.password !== '')
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password_confirmation?: string | null;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  role!: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @MaxLength(255)
  image?: string | null;
}

export class ChangeAdminActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class AdminIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
