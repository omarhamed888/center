import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsString() @MinLength(1) @MaxLength(255) identifier!: string;
  @IsString() @MinLength(1) @MaxLength(255) password!: string;
  @IsOptional() @IsBoolean() remember?: boolean;
}
