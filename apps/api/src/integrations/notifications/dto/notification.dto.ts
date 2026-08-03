import { IsOptional, IsString, Matches } from 'class-validator';

export class NotificationIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}

export class NotificationsQueryDto {
  /** Default unseen (Blade header). Pass `all` to include seen rows. */
  @IsOptional()
  @IsString()
  @Matches(/^(unseen|all)$/)
  filter?: 'unseen' | 'all';
}
