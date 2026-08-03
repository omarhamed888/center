import { IsBooleanString, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateExpenseTypeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}

export class UpdateExpenseTypeDto {
  @IsString()
  @IsIn(['ar', 'en'])
  locale!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}

export class ChangeExpenseTypeActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class ExpenseTypeIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
