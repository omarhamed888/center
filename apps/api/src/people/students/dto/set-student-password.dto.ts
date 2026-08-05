import { IsString, MaxLength, MinLength } from 'class-validator';

/** Admin-assisted password set (Nest workaround while public forgot/reset mail is deferred). */
export class SetStudentPasswordDto {
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password_confirmation!: string;
}
