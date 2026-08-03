import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class ExamEnrollmentGradeBandDto {
  // Mirror Laravel ExamEnrollmentGradesRequest: grade_ids.* required|numeric|exists:grade_settings,id
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  grade_settings_id!: string;

  // Mirror min_value.* required|numeric|distinct
  @Type(() => Number)
  @IsNumber()
  min_value!: number;

  // Mirror max_value.* required|numeric|distinct
  @Type(() => Number)
  @IsNumber()
  max_value!: number;
}

export class CreateExamEnrollmentDto {
  // Mirror Laravel ExamEnrollmentRequest: required|string
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  // Path-only this slice; binary upload / download deferred
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @MaxLength(255)
  image?: string | null;

  // Mirror nullable|date_format:Y-m-d; model defaults to today when null
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  test_date?: string | null;

  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  group_id!: string;

  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  subject_id!: string;

  // Controller + ExamEnrollmentGradesRequest (form fields outside ExamEnrollmentRequest)
  @Type(() => Number)
  @IsInt()
  final_grade!: number;

  @IsString()
  @IsIn(['percentage', 'absolute'])
  grading_type!: 'percentage' | 'absolute';

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ExamEnrollmentGradeBandDto)
  grades!: ExamEnrollmentGradeBandDto[];
}

export class UpdateExamEnrollmentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @MaxLength(255)
  image?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  test_date?: string | null;

  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  group_id!: string;

  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  subject_id!: string;

  @Type(() => Number)
  @IsInt()
  final_grade!: number;

  @IsString()
  @IsIn(['percentage', 'absolute'])
  grading_type!: 'percentage' | 'absolute';

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ExamEnrollmentGradeBandDto)
  grades!: ExamEnrollmentGradeBandDto[];
}

export class ExamEnrollmentIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
