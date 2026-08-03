import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const positiveIntString = /^[1-9][0-9]*$/;
const billingMonthPattern = /^\d{4}-\d{2}$/;

/** One teacher payment line — mirrors Laravel parallel amount/paid/bonus/... arrays. */
export class TeacherTransactionLineDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paid!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  bonus!: number;

  @Type(() => Number)
  @IsNumber()
  discounted!: number;

  @IsString()
  @Matches(positiveIntString)
  payment_status_id!: string;

  @IsString()
  @Matches(positiveIntString)
  teacher_id!: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @Matches(positiveIntString)
  group_id?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @Matches(positiveIntString)
  subject_id?: string | null;

  @IsString()
  payment_type!: string;
}

export class CreateTeacherTransactionDto {
  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;

  @IsString()
  @Matches(billingMonthPattern)
  billing_month!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TeacherTransactionLineDto)
  lines!: TeacherTransactionLineDto[];
}

export class UpdateTeacherTransactionDto {
  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;

  @IsString()
  @Matches(billingMonthPattern)
  billing_month!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TeacherTransactionLineDto)
  lines!: TeacherTransactionLineDto[];
}

export class TeacherTransactionIdParamDto {
  @IsString()
  @Matches(positiveIntString)
  id!: string;
}
