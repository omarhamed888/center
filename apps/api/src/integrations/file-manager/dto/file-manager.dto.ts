import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class FileManagerListQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  path?: string;
}

export class FileManagerPathQueryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  path!: string;
}

export class CreateFileManagerDirectoryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  path!: string;
}

export class MoveFileManagerPathDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  source_path!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  target_path!: string;
}
