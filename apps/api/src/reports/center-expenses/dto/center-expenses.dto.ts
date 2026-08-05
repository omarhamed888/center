import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export class CenterExpensesQueryDto {
  /** Catalog / PHP Livewire alias for start date. */
  @IsOptional()
  @IsString()
  @Matches(datePattern)
  from_date?: string;

  @IsOptional()
  @IsString()
  @Matches(datePattern)
  to_date?: string;

  @IsOptional()
  @IsString()
  @Matches(datePattern)
  start_date?: string;

  @IsOptional()
  @IsString()
  @Matches(datePattern)
  end_date?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  expenses_type_id?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  per_page?: number;
}
