import { Type } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

const positiveIntString = /^[1-9][0-9]*$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export class CreateExpenseTypeOptionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}

export class CreateExpenseDto {
  @IsString()
  @Matches(positiveIntString)
  expenses_type_id!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  value!: number;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(255)
  note?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @Matches(datePattern)
  finance_date?: string | null;
}

export class UpdateExpenseDto {
  @IsString()
  @Matches(positiveIntString)
  expenses_type_id!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  value!: number;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(255)
  note?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsString()
  @Matches(datePattern)
  finance_date?: string | null;
}

export class ExpenseIdParamDto {
  @IsString()
  @Matches(positiveIntString)
  id!: string;
}
