import { Type } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const monthPattern = /^\d{4}-\d{2}$/;

export class StudentsGradesQueryDto {
  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  academic_year_id?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  group_id?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  exam_id?: string;

  /** Livewire `selectedMonth` as `Y-m` against exam `test_date`. */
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
  @IsNumber()
  min_grade?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  max_grade?: number;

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
