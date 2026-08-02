import { IsString, MaxLength, MinLength } from 'class-validator';

export class PasswordConfirmDto {
  @IsString() @MinLength(1) @MaxLength(255) password!: string;
}
