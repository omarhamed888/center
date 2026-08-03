import { IsBooleanString, IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreatePaymentStatusDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  // Mirror Laravel PaymentStatusRequest: required|string|unique:payment_statuses,color
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  color!: string;
}

export class UpdatePaymentStatusDto {
  @IsString()
  @IsIn(['ar', 'en'])
  locale!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  color!: string;
}

export class ChangePaymentStatusActiveDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;

  @IsBooleanString()
  value!: string;
}

export class PaymentStatusIdParamDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  id!: string;
}
