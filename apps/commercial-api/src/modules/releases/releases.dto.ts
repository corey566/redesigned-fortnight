import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
} from "class-validator";

export type ReleaseChannel = "STABLE" | "EARLY" | "SECURITY";

export class CreateReleaseDto {
  @IsString()
  @Matches(/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/)
  version!: string;

  @IsString()
  @IsIn(["STABLE", "EARLY", "SECURITY"])
  channel!: ReleaseChannel;

  @IsUrl({ require_tld: false })
  artifactUrl!: string;

  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  artifactSha256!: string;

  @IsString()
  @Length(1, 20000)
  notes!: string;

  @IsOptional()
  @IsString()
  @Length(1, 40)
  minimumVersion?: string;

  @IsOptional()
  @IsBoolean()
  publish?: boolean;
}
