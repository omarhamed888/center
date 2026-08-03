import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export class StudentsPaymentsQueryDto {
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
  academic_year_id?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  group_id?: string;

  /** Livewire default `'all'`; otherwise a payment_statuses id. */
  @IsOptional()
  @IsString()
  @MaxLength(32)
  payment_status_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  /** Livewire `$perPage = 10`. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  per_page?: number;
}
