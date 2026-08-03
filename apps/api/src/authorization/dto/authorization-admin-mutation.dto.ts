import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const canonicalId = /^[1-9][0-9]*$/;
const reasonCodePattern = /^[a-z][a-z0-9_]{1,94}$/;

class AuthorizationMutationBaseDto {
  @IsString()
  @Matches(canonicalId)
  expectedGlobalVersion!: string;

  @IsString()
  @Matches(reasonCodePattern)
  reasonCode!: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9._:-]+$/)
  requestId?: string;
}

export class ChangePrimaryJobTitleDto extends AuthorizationMutationBaseDto {
  @IsIn(['admin', 'teacher', 'student'])
  subjectPrincipalType!: 'admin' | 'teacher' | 'student';

  @IsString()
  @Matches(canonicalId)
  subjectPrincipalId!: string;

  @IsString()
  @Matches(canonicalId)
  newJobTitleId!: string;

  @IsString()
  @Matches(canonicalId)
  expectedPrincipalVersion!: string;
}

export class SetRoleDecisionDto extends AuthorizationMutationBaseDto {
  @IsString()
  @Matches(canonicalId)
  roleId!: string;

  @IsString()
  @Matches(canonicalId)
  resourceActionId!: string;

  @IsIn(['allow', 'deny'])
  effect!: 'allow' | 'deny';

  @IsString()
  @Matches(canonicalId)
  expectedRoleVersion!: string;
}

export class SuspendPrincipalDto extends AuthorizationMutationBaseDto {
  @IsIn(['admin', 'teacher', 'student'])
  subjectPrincipalType!: 'admin' | 'teacher' | 'student';

  @IsString()
  @Matches(canonicalId)
  subjectPrincipalId!: string;

  @IsString()
  @Matches(canonicalId)
  expectedPrincipalVersion!: string;
}

export class RevokeAssignmentDto extends AuthorizationMutationBaseDto {
  @IsIn(['admin', 'teacher', 'student'])
  subjectPrincipalType!: 'admin' | 'teacher' | 'student';

  @IsString()
  @Matches(canonicalId)
  subjectPrincipalId!: string;

  @IsString()
  @Matches(canonicalId)
  assignmentId!: string;

  @IsString()
  @Matches(canonicalId)
  expectedPrincipalVersion!: string;
}
