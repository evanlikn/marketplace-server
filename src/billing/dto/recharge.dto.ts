import { IsNumber, Min } from "class-validator";

export class RechargeDto {
  @IsNumber()
  @Min(0.01)
  amount!: number;
}
