import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { CRUD_LIST_MAX_LIMIT } from './crud-list-pagination';

/** Shared query DTO for CRUD list endpoints that return arrays. */
export class CrudListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(CRUD_LIST_MAX_LIMIT)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(CRUD_LIST_MAX_LIMIT)
  per_page?: number;
}
