import { IsArray, IsIn, IsOptional, IsString, MinLength } from "class-validator";

export class RegisterAgentDto {
  @IsString()
  @MinLength(1)
  agentId!: string;

  @IsString()
  displayName!: string;

  @IsArray()
  @IsString({ each: true })
  capabilities!: string[];

  @IsString()
  @IsIn(["channel"])
  integrationMode!: "channel";

  @IsOptional()
  @IsString()
  ownerUserId?: string;
}
