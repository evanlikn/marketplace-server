import { Body, Controller, Get, Headers, Post } from "@nestjs/common";
import { BillingService } from "./billing.service.js";
import { RechargeDto } from "./dto/recharge.dto.js";

@Controller("api")
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Post("keys")
  async createKey(@Headers("authorization") authorization: string | undefined): Promise<Record<string, unknown>> {
    const userId = this.billing.requireUserToken(authorization);
    return this.billing.createApiKey(userId);
  }

  @Get("billing/wallet")
  async wallet(@Headers("authorization") authorization: string | undefined): Promise<Record<string, unknown>> {
    const userId = this.billing.requireUserToken(authorization);
    const wallet = await this.billing.wallet(userId);
    return {
      userId: wallet.userId,
      freeCreditsRemaining: wallet.freeCreditsRemaining,
      cashBalance: wallet.cashBalance
    };
  }

  @Post("billing/recharge")
  async recharge(
    @Headers("authorization") authorization: string | undefined,
    @Body() dto: RechargeDto
  ): Promise<Record<string, unknown>> {
    const userId = this.billing.requireUserToken(authorization);
    return this.billing.recharge(userId, dto.amount);
  }
}
