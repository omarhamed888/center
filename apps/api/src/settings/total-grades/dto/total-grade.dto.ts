import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';

export class TotalGradeRatingDto {
  // Mirror Laravel TotalGradeRequest: grade_ids.* required|numeric|exists:grade_settings,id
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  grade_settings_id!: string;

  // Mirror Laravel TotalGradeRequest: min_value.* required|numeric|distinct
  @Type(() => Number)
  @IsNumber()
  min_value!: number;

  // Mirror Laravel TotalGradeRequest: max_value.* required|numeric|distinct
  @Type(() => Number)
  @IsNumber()
  max_value!: number;
}

export class CreateTotalGradeDto {
  // Mirror Laravel TotalGradeRequest: required|integer|unique:total_grades,final_grade
  @Type(() => Number)
  @IsInt()
  final_grade!: number;

  @IsString()
  @IsIn(['percentage', 'absolute'])
  grading_type!: 'percentage' | 'absolute';

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TotalGradeRatingDto)
  ratings!: TotalGradeRatingDto[];
}

export class UpdateTotalGradeDto {
  @Type(() => Number)
  @IsInt()
  final_grade!: number;

  @IsString()
  @IsIn(['percentage', 'absolute'])
  grading_type!: 'percentage' | 'absolute';

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TotalGradeRatingDto)
  ratings!: TotalGradeRatingDto[];
}

export class TotalGradeIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
