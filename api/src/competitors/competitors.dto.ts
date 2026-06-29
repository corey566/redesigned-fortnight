import { IsOptional, IsString } from 'class-validator';
export class CreateCompetitorDto {
  @IsString() name!: string;
  @IsString() domain!: string;
  @IsOptional() @IsString() kind?: string;
  @IsOptional() @IsString() country?: string;
  @IsOptional() @IsString() language?: string;
}
