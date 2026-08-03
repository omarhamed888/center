import { IsBooleanString, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateDailyStudyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  // Mirror Laravel DailyStudyRequest: required|string|unique:daily_studys,color
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  color!: string;
}

export class UpdateDailyStudyDto {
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

export class ChangeDailyStudyActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class DailyStudyIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
