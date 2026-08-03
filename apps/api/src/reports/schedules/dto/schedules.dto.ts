import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

export class SchedulesReportQueryDto {
  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  academic_year_id?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  group_id?: string;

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
