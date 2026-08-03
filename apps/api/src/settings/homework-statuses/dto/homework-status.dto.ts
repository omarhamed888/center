import { IsBooleanString, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateHomeworkStatusDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  // Mirror Laravel HomeworkStatusRequest: required|string|unique:homework_statuses,color
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  color!: string;
}

export class UpdateHomeworkStatusDto {
  @IsString()
  @IsIn(['ar', 'en'])
  locale!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  color!: string;
}

export class ChangeHomeworkStatusActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class HomeworkStatusIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
