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

/** One billing-month line for create — mirrors Laravel paid/remain/status keyed by Y-m. */
export class CreateStudentTransactionMonthDto {
  @IsString()
  @Matches(billingMonthPattern)
  billing_month!: string;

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

  // Accepted for request shape parity; create repository recalculates for status 2
  @Type(() => Number)
  @IsNumber()
  discounted!: number;
}

export class CreateStudentTransactionDto {
  @IsString()
  @Matches(positiveIntString)
  group_id!: string;

  @IsString()
  @Matches(positiveIntString)
  student_id!: string;

  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;

  // Per-month owed amount (typically group.payment_student)
  @Type(() => Number)
  @IsNumber()
  amount!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateStudentTransactionMonthDto)
  months!: CreateStudentTransactionMonthDto[];
}

/** One existing detail line for update — mirrors transaction_id.* parallel arrays. */
export class UpdateStudentTransactionLineDto {
  @IsString()
  @Matches(positiveIntString)
  transaction_id!: string;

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

  @Type(() => Number)
  @IsNumber()
  discounted!: number;
}

export class UpdateStudentTransactionDto {
  @IsString()
  @Matches(positiveIntString)
  group_id!: string;

  @IsString()
  @Matches(positiveIntString)
  student_id!: string;

  @IsString()
  @Matches(positiveIntString)
  academic_year_id!: string;

  // Required in Laravel StudentTransactionRequest; update repository does not mutate amount
  @Type(() => Number)
  @IsNumber()
  amount!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => UpdateStudentTransactionLineDto)
  lines!: UpdateStudentTransactionLineDto[];
}

export class StudentTransactionShowParamsDto {
  @IsString()
  @Matches(positiveIntString)
  groupId!: string;

  @IsString()
  @Matches(positiveIntString)
  studentId!: string;

  @IsString()
  @Matches(positiveIntString)
  academicYearId!: string;
}

export class StudentTransactionUpdateParamsDto {
  @IsString()
  @Matches(positiveIntString)
  groupId!: string;

  @IsString()
  @Matches(positiveIntString)
  studentId!: string;
}

export class StudentTransactionDeleteParamsDto {
  @IsString()
  @Matches(positiveIntString)
  groupId!: string;

  @IsString()
  @Matches(positiveIntString)
  studentId!: string;

  @IsString()
  @Matches(positiveIntString)
  academicYearId!: string;
}
