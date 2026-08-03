import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBooleanString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const positiveIntString = /^[1-9][0-9]*$/;

export class CreateGroupDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;

  @IsString()
  @Matches(positiveIntString)
  study_class_id!: string;

  @IsString()
  @Matches(positiveIntString)
  classroom_id!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  subject_ids!: string[];

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  teacher_ids!: string[];

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  payment_student!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  student_number!: number;
}

export class UpdateGroupDto {
  @IsOptional()
  @IsString()
  @IsIn(['ar', 'en'])
  locale?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;

  @IsString()
  @Matches(positiveIntString)
  study_class_id!: string;

  @IsString()
  @Matches(positiveIntString)
  classroom_id!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  subject_ids!: string[];

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  teacher_ids!: string[];

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  payment_student!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  student_number!: number;
}

export class ChangeGroupActiveDto {
  @IsString()
  @Matches(positiveIntString)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class GroupIdParamDto {
  @IsString()
  @Matches(positiveIntString)
  id!: string;
}
