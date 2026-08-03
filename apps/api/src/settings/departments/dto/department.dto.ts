import { IsBooleanString, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateDepartmentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}

export class UpdateDepartmentDto {
  @IsString()
  @IsIn(['ar', 'en'])
  locale!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}

export class ChangeDepartmentActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class DepartmentIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
