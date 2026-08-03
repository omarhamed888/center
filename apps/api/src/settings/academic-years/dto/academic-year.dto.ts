import { IsBooleanString, IsDateString, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateAcademicYearDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsDateString()
  start_date!: string;

  @IsDateString()
  end_date!: string;
}

export class UpdateAcademicYearDto {
  @IsString()
  @IsIn(['ar', 'en'])
  locale!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsDateString()
  start_date!: string;

  @IsDateString()
  end_date!: string;
}

export class ChangeAcademicYearActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class AcademicYearIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
