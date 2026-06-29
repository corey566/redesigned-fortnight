import { IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateBrandKitDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  instructions?: string;
}
