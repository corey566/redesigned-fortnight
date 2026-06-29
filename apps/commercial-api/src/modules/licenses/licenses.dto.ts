import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from "class-validator";

export class CreateLicenseDto {
  @IsUUID()
  organizationId!: string;

  @IsString()
  @Length(2, 60)
  edition!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  featureKeys!: string[];

  @IsObject()
  limits!: Record<string, number>;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsInt()
  @Min(1)
  @Max(1000)
  maximumActivations!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(90)
  offlineGraceDays?: number;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  notes?: string;
}

export class ActivateLicenseDto {
  @IsString()
  @Length(20, 300)
  activationKey!: string;

  @IsUUID()
  installationId!: string;

  @IsString()
  @Length(2, 160)
  installationName!: string;

  @IsString()
  @Length(16, 500)
  fingerprint!: string;

  @IsOptional()
  @IsString()
  @Length(1, 40)
  appVersion?: string;
}

export class RefreshActivationDto {
  @IsUUID()
  activationId!: string;

  @IsUUID()
  installationId!: string;

  @IsString()
  @Length(16, 500)
  fingerprint!: string;

  @IsOptional()
  @IsString()
  @Length(1, 40)
  appVersion?: string;
}
