import {
  ArrayMinSize,
  IsArray,
  IsBooleanString,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { normalizeEgyptianMobile } from '../../common/egyptian-mobile';

const egyptianMobile = /^01\d{9}$/;
const positiveIntString = /^[1-9][0-9]*$/;
export const STUDENT_PAYMENT_STATUS_IDS = ['1', '2', '3', '4'] as const;

export class CreateStudentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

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

  // Mirror Laravel StudentRequest create: required|numeric|exists:types,id
  @IsString()
  @Matches(positiveIntString)
  type_id!: string;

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

  // Spatie role name for guard student (Laravel form value="{{$role->name}}")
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

  // Mirror Laravel StudentRequest create: required|array + exists:groups,id
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  group_ids!: string[];

  // Student-facing statuses: due, discounted, exempt, and paid.
  @IsString()
  @IsIn([...STUDENT_PAYMENT_STATUS_IDS])
  payment_status_id!: string;
}

export class UpdateStudentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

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

  @IsString()
  @Matches(positiveIntString)
  type_id!: string;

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

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  group_ids!: string[];

  // Mirror Laravel update: required|exists:payment_statuses,id (no in:1,2,3)
  @IsString()
  @Matches(positiveIntString)
  payment_status_id!: string;
}

export class ChangeStudentActiveDto {
  @IsString()
  @Matches(positiveIntString)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class StudentIdParamDto {
  @IsString()
  @Matches(positiveIntString)
  id!: string;
}
