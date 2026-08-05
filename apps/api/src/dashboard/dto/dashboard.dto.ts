import { IsOptional, IsString, Matches } from 'class-validator';

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export class DashboardCalendarQueryDto {
  @IsOptional()
  @IsString()
  @Matches(datePattern)
  start?: string;

  @IsOptional()
  @IsString()
  @Matches(datePattern)
  end?: string;
}
