import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

export class AuthorizationAdminPageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  afterId?: string;
}

export class AuthorizationPrincipalsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsString()
  @Matches(/^(admin|teacher|student):[1-9][0-9]*$/)
  afterId?: string;

  @IsOptional()
  @IsIn(['admin', 'teacher', 'student'])
  principalType?: 'admin' | 'teacher' | 'student';
}

export class AuthorizationPrincipalParamsDto {
  @IsIn(['admin', 'teacher', 'student'])
  principalType!: 'admin' | 'teacher' | 'student';

  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  principalId!: string;
}

export class AuthorizationIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
