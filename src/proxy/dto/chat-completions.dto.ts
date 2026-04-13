import { IsArray, IsBoolean, IsNumber, IsOptional, IsString, Min, Max } from "class-validator";

export class ChatMessageDto {
  @IsString()
  role!: string;

  content!: unknown;
}

export class ChatCompletionsDto {
  @IsString()
  model!: string;

  @IsArray()
  messages!: ChatMessageDto[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(2)
  temperature?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  max_tokens?: number;

  @IsOptional()
  @IsBoolean()
  stream?: boolean;
}
