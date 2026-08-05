import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

/** Existing Nest view cells used by the admin React nav (no new cells). */
export const NAV_VIEW_RESOURCE_KEYS = [
  'authorization.system',
  'authorization.roles',
  'authorization.job_titles',
  'authorization.principals',
  'authorization.audit',
  'people.admins',
  'people.teachers',
  'people.students',
  'settings.general',
  'settings.languages',
  'settings.departments',
  'settings.study-classes',
  'settings.subjects',
  'settings.classrooms',
  'settings.behaviors',
  'settings.daily-studies',
  'settings.types',
  'settings.homework-statuses',
  'settings.expense-types',
  'settings.payment-statuses',
  'settings.academic-years',
  'settings.grades',
  'settings.total-grades',
  'settings.subject-grades',
  'groups.groups',
  'groups.group-schedules',
  'groups.student-groups',
  'groups.group-sessions',
  'exams.exam-enrollments',
  'exams.exam-grades',
  'financials.expenses',
  'financials.group-transactions',
  'financials.student-transactions',
  'financials.teacher-transactions',
  'reports.students-payments',
  'reports.attendance-absence',
  'reports.daily-follow-up',
  'reports.students-grades',
  'reports.schedules',
  'reports.track-financials',
  'reports.full-report',
  'integrations.file-manager',
  'integrations.notifications',
] as const;

export type NavViewResourceKey = (typeof NAV_VIEW_RESOURCE_KEYS)[number];

export class AuthorizationCheckCellItemDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  @IsIn(NAV_VIEW_RESOURCE_KEYS)
  resourceKey!: NavViewResourceKey;

  @Equals('view')
  actionKey!: 'view';
}

export class AuthorizationCheckCellsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(80)
  @ValidateNested({ each: true })
  @Type(() => AuthorizationCheckCellItemDto)
  cells!: AuthorizationCheckCellItemDto[];
}
