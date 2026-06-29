import { IsDateString, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';

const HOSTNAME = /^(?=.{1,253}$)(?!-)(?:[a-zA-Z0-9-]{1,63}\.)*[a-zA-Z0-9-]{1,63}$/;

export class AddDomainDto {
  @IsString() @Matches(HOSTNAME) hostname!: string;
  @IsOptional() @IsString() @MaxLength(100) provider?: string;
  @IsOptional() @IsUUID() parentDomainId?: string;
  @IsOptional() @IsString() @MaxLength(100) dnsZoneId?: string;
  @IsOptional() @IsString() @MaxLength(100) registrar?: string;
  @IsOptional() @IsDateString() expiresAt?: string;
}

export class CheckDomainDto {
  @IsString() @Matches(HOSTNAME) hostname!: string;
}

export class PlanSiteDto {
  @IsOptional() @IsUUID() mainSiteId?: string;
  @IsString() @MinLength(2) @MaxLength(200) topic!: string;
  @IsOptional() @IsString() @MaxLength(500) audience?: string;
  @IsOptional() @IsString() @Matches(HOSTNAME) parentDomain?: string;
  @IsOptional() @IsIn(['root', 'subdomain']) deploymentType?: 'root' | 'subdomain';
}

export class ApproveDomainPlanDto {
  @IsString() @Matches(HOSTNAME) hostname!: string;
}
