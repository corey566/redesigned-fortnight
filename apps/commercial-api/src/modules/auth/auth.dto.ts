import { IsEmail, IsOptional, IsString, IsUUID, Length, Matches } from "class-validator";

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(14, 200)
  password!: string;

  @IsString()
  @Length(2, 100)
  displayName!: string;

  @IsString()
  @Length(2, 120)
  organizationName!: string;

  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  organizationSlug!: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(1, 200)
  password!: string;

  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
