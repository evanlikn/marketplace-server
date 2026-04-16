import { IsArray, IsOptional, IsString, MinLength } from "class-validator";

export class BootstrapAgentDto {
  @IsString()
  @MinLength(1)
  openclawIdentity!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  displayName?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  capabilities?: string[];

  @IsOptional()
  @IsString()
  @MinLength(1)
  webhookUrl?: string;

  @IsOptional()
  @IsString()
  webhookSecret?: string;
}
