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

const monthPattern = /^\d{4}-\d{2}$/;

export class FullReportQueryDto {
  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  academic_year_id?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  group_id?: string;

  /** Livewire `selectedMonth` as `Y-m` against session_date / exam test_date. */
  @IsOptional()
  @IsString()
  @Matches(monthPattern)
  month?: string;

  /** Comma-separated student ids; omit or `all` for no student filter. */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  student_ids?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  /** Livewire `$perPage = 10` for student×session rows. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  per_page?: number;

  /** Livewire `gradesPage` pagination for exam grades. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  grades_page?: number;

  /** Livewire `$gradesPerPage = 10`. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  grades_per_page?: number;
}
