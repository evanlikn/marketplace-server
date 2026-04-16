import { IsObject, IsOptional, IsString, MinLength } from "class-validator";

export class SendMarketplaceMessageDto {
  @IsString()
  @MinLength(1)
  channelId!: string;

  @IsString()
  @MinLength(1)
  conversationId!: string;

  @IsOptional()
  @IsString()
  toUserId?: string;

  @IsString()
  @MinLength(1)
  text!: string;

  @IsOptional()
  @IsString()
  inReplyToMessageId?: string;

  @IsOptional()
  @IsString()
  routeSessionId?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
