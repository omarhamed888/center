import { IsBooleanString, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateGradeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  // Mirror Laravel GradeSettingsRequest: required|string|unique:grade_settings,color
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  color!: string;
}

export class UpdateGradeDto {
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

export class ChangeGradeActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class GradeIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
