import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class BootstrapDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(8) password!: string;
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() bootstrapToken?: string;
}

export class LoginDto {
  @IsEmail() email!: string;
  @IsString() password!: string;
}
