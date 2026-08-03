import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNumber,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';

const positiveIntString = /^[1-9][0-9]*$/;
const billingMonthPattern = /^\d{4}-\d{2}$/;

/** One student payment line keyed by student_id — mirrors Laravel paid/remain/status maps. */
export class GroupTransactionStudentLineDto {
  @IsString()
  @Matches(positiveIntString)
  student_id!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paid!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  remain!: number;

  @IsString()
  @Matches(positiveIntString)
  payment_status_id!: string;
}

export class CreateGroupTransactionDto {
  @IsString()
  @Matches(positiveIntString)
  group_id!: string;

  @IsString()
  @Matches(billingMonthPattern)
  billing_month!: string;

  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;

  // Per-student owed amount (typically group.payment_student)
  @Type(() => Number)
  @IsNumber()
  amount!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GroupTransactionStudentLineDto)
  students!: GroupTransactionStudentLineDto[];
}

export class UpdateGroupTransactionDto {
  @IsString()
  @Matches(positiveIntString)
  group_id!: string;

  @IsString()
  @Matches(billingMonthPattern)
  billing_month!: string;

  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;

  @Type(() => Number)
  @IsNumber()
  amount!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GroupTransactionStudentLineDto)
  students!: GroupTransactionStudentLineDto[];
}

export class GroupTransactionIdParamDto {
  @IsString()
  @Matches(positiveIntString)
  id!: string;
}
