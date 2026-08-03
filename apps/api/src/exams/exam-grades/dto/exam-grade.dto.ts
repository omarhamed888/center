import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class ExamGradeScoreDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  student_id!: string;

  // Mirror ExamGradesRequest: grades.* nullable|numeric|min:0
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  grade?: number | null;

  // Mirror attend.* nullable|boolean; Livewire defaults missing attend to true
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  attend?: boolean;
}

export class UpsertExamGradesDto {
  // Mirror ExamGradesRequest academic_year_id; when omitted Nest uses exam/group year
  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  academic_year_id?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ExamGradeScoreDto)
  scores!: ExamGradeScoreDto[];
}

export class ExamGradeTestIdParamDto {
  // Resource keyed by exam enrollment id (Laravel test_id)
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  testId!: string;
}
