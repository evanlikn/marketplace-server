import { IsString } from "class-validator";

export class UnregisterAgentDto {
  @IsString()
  agentId!: string;
}
