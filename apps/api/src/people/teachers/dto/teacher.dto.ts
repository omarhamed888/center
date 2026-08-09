import { Transform, Type } from 'class-transformer';
import {
  IsBooleanString,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { normalizeEgyptianMobile } from '../../common/egyptian-mobile';

const egyptianMobile = /^01\d{9}$/;

export class CreateTeacherDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  user_name!: string;

  @IsString()
  @Transform(({ value }) => normalizeEgyptianMobile(value))
  @Matches(egyptianMobile)
  phone!: string;

  @IsString()
  @Transform(({ value }) => normalizeEgyptianMobile(value))
  @Matches(egyptianMobile)
  whatsapp!: string;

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

  // Spatie role name for guard teacher (Laravel form value="{{$role->name}}")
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

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @MaxLength(255)
  address?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  notes?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @Type(() => Number)
  @IsNumber()
  salary?: number | null;

  @IsString()
  @IsIn(['full_time', 'part_time'])
  employment_type!: 'full_time' | 'part_time';
}

export class UpdateTeacherDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  user_name!: string;

  @IsString()
  @Transform(({ value }) => normalizeEgyptianMobile(value))
  @Matches(egyptianMobile)
  phone!: string;

  @IsString()
  @Transform(({ value }) => normalizeEgyptianMobile(value))
  @Matches(egyptianMobile)
  whatsapp!: string;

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

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @MaxLength(255)
  address?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  notes?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @Type(() => Number)
  @IsNumber()
  salary?: number | null;

  @IsString()
  @IsIn(['full_time', 'part_time'])
  employment_type!: 'full_time' | 'part_time';
}

export class ChangeTeacherActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class TeacherIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
