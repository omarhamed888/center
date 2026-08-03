import {
  ArrayUnique,
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

const positiveIntString = /^[1-9][0-9]*$/;
const dateYmd = /^\d{4}-\d{2}-\d{2}$/;
const timeHm = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export class CreateGroupSessionDto {
  @IsString()
  @Matches(positiveIntString)
  group_id!: string;

  @IsString()
  @Matches(positiveIntString)
  subject_id!: string;

  @IsOptional()
  @IsString()
  @Matches(dateYmd)
  start_date?: string;

  @IsOptional()
  @IsString()
  @Matches(timeHm)
  start_time?: string;
}

export class UpdateGroupSessionDto {
  @IsString()
  @Matches(positiveIntString)
  group_id!: string;

  @IsOptional()
  @IsString()
  @Matches(dateYmd)
  start_date?: string;

  @IsOptional()
  @IsString()
  @Matches(timeHm)
  start_time?: string;
}

export class UpdateStudentAttendanceDto {
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  student_id?: string[];
}

/**
 * Mirror Laravel DailyFollowUpRequest keyed maps (`homework_status_ids[studentId]`, etc.).
 * Value existence is enforced in the service (exists:* rules).
 */
export class UpdateDailyFollowUpDto {
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(positiveIntString, { each: true })
  student_ids!: string[];

  @IsObject()
  homework_status_ids!: Record<string, string>;

  @IsObject()
  student_behavior_ids!: Record<string, string>;

  @IsObject()
  daily_study_ids!: Record<string, string>;

  @IsOptional()
  @IsObject()
  notes?: Record<string, string | null>;
}

export class GroupSessionIdParamDto {
  @IsString()
  @Matches(positiveIntString)
  id!: string;
}
