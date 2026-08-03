import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  Validate,
  ValidateNested,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

const positiveIntString = /^[1-9][0-9]*$/;
const timeHm = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

@ValidatorConstraint({ name: 'endAfterStart', async: false })
class EndAfterStartConstraint implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const slot = args.object as TimeSlotDto;
    if (!slot?.start_time || !slot?.end_time) return true;
    return slot.end_time > slot.start_time;
  }

  defaultMessage(): string {
    return 'end_time must be after start_time.';
  }
}

export class TimeSlotDto {
  @IsOptional()
  @IsString()
  @Matches(positiveIntString)
  schedule_id?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(6)
  day_of_week!: number;

  @IsString()
  @Matches(timeHm)
  start_time!: string;

  @IsString()
  @Matches(timeHm)
  @Validate(EndAfterStartConstraint)
  end_time!: string;
}

export class CreateGroupScheduleDto {
  @IsString()
  @Matches(positiveIntString)
  group_id!: string;

  @IsString()
  @Matches(positiveIntString)
  subject_id!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TimeSlotDto)
  time_slots!: TimeSlotDto[];
}

export class UpdateGroupScheduleDto {
  @IsString()
  @Matches(positiveIntString)
  group_id!: string;

  @IsString()
  @Matches(positiveIntString)
  subject_id!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TimeSlotDto)
  time_slots!: TimeSlotDto[];
}

export class GroupScheduleParamsDto {
  @IsString()
  @Matches(positiveIntString)
  groupId!: string;

  @IsString()
  @Matches(positiveIntString)
  subjectId!: string;
}
