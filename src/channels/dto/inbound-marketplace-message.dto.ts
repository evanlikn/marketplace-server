import { IsObject, IsOptional, IsString, MinLength } from "class-validator";

export class InboundMarketplaceMessageDto {
  @IsString()
  @MinLength(1)
  conversationId!: string;

  @IsString()
  @MinLength(1)
  userId!: string;

  @IsString()
  @MinLength(1)
  text!: string;

  @IsOptional()
  @IsString()
  targetAgentId?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
