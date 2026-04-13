import { IsInt, IsString, Min } from "class-validator";

export class HeartbeatAgentDto {
  @IsString()
  agentId!: string;

  @IsInt()
  @Min(1)
  seq!: number;
}
