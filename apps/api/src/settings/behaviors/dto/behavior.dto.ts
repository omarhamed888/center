import { IsBooleanString, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateBehaviorDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  // Mirror Laravel StudentBehaviorRequest: required|string|unique:student_behaviors,color
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  color!: string;
}

export class UpdateBehaviorDto {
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

export class ChangeBehaviorActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class BehaviorIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
