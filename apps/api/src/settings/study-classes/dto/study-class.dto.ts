import { IsBooleanString, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateStudyClassDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}

export class UpdateStudyClassDto {
  @IsString()
  @IsIn(['ar', 'en'])
  locale!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}

export class ChangeStudyClassActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class StudyClassIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
