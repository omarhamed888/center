import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsString,
  Matches,
} from 'class-validator';

const positiveIntString = /^[1-9][0-9]*$/;

export class CreateStudentGroupDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  student_ids!: string[];

  @IsString()
  @Matches(positiveIntString)
  group_id!: string;

  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;
}

export class UpdateStudentGroupDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  student_ids!: string[];

  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;
}

export class StudentGroupIdParamDto {
  @IsString()
  @Matches(positiveIntString)
  id!: string;
}
