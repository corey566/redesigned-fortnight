import { IsEmail, IsOptional, IsString, Length } from "class-validator";

export class CreateLeadDto {
  @IsString()
  @Length(2, 100)
  name!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  @Length(0, 160)
  company?: string;

  @IsOptional()
  @IsString()
  @Length(0, 4000)
  message?: string;

  @IsOptional()
  @IsString()
  @Length(0, 100)
  source?: string;
}
