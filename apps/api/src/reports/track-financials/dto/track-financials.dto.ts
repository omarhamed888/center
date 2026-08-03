import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export const TRACK_FINANCIALS_AUDITABLE_TYPES = [
  'all',
  'App\\Models\\StudentTransactionDetail',
  'App\\Models\\TeacherTransactionDetail',
  'App\\Models\\Finance',
] as const;

export const TRACK_FINANCIALS_EVENTS = ['all', 'created', 'updated', 'deleted'] as const;

export class TrackFinancialsQueryDto {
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
  @IsIn([...TRACK_FINANCIALS_AUDITABLE_TYPES])
  auditable_type?: (typeof TRACK_FINANCIALS_AUDITABLE_TYPES)[number];

  @IsOptional()
  @IsString()
  @IsIn([...TRACK_FINANCIALS_EVENTS])
  event?: (typeof TRACK_FINANCIALS_EVENTS)[number];

  @IsOptional()
  @IsString()
  @IsIn(['ASC', 'DESC'])
  order_by?: 'ASC' | 'DESC';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  /** Eloquent `paginate()` default is 15 (Livewire `$perPage` is unused). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  per_page?: number;
}
