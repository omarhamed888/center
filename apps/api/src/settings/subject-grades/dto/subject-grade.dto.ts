import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class SubjectGradeBandDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  color!: string;

  // Mirror Laravel GradesRequest: min_value.* required|numeric|distinct
  @Type(() => Number)
  @IsInt()
  min_value!: number;

  // Mirror Laravel GradesRequest: max_value.* required|numeric|distinct
  @Type(() => Number)
  @IsInt()
  max_value!: number;
}

export class CreateSubjectGradeDto {
  // Mirror Laravel GradesRequest: required|numeric|exists:subjects,id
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
  @Type(() => SubjectGradeBandDto)
  bands!: SubjectGradeBandDto[];
}

export class UpdateSubjectGradeDto {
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
  @Type(() => SubjectGradeBandDto)
  bands!: SubjectGradeBandDto[];
}

export class SubjectGradeIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
