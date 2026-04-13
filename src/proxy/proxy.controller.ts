import { Body, Controller, Get, Headers, Post } from "@nestjs/common";
import { BillingService } from "../billing/billing.service.js";
import { ProxyService } from "./proxy.service.js";
import { ChatCompletionsDto } from "./dto/chat-completions.dto.js";

@Controller("v1")
export class ProxyController {
  constructor(
    private readonly billing: BillingService,
    private readonly proxy: ProxyService
  ) {}

  @Get("models")
  async listModels(@Headers("authorization") authorization: string | undefined): Promise<Record<string, unknown>> {
    await this.billing.validateApiKey(authorization);
    return { object: "list", data: await this.proxy.listModels() };
  }

  @Post("chat/completions")
  async chatCompletions(
    @Headers("authorization") authorization: string | undefined,
    @Body() dto: ChatCompletionsDto
  ): Promise<Record<string, unknown>> {
    const key = await this.billing.validateApiKey(authorization);
    const agentId = await this.proxy.resolveTargetAgent(dto.model);
    await this.billing.charge(key.userId, 0.01);

    return {
      id: "chatcmpl_nest_module",
      object: "chat.completion",
      model: dto.model,
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: `Handled by ${agentId}.` },
          finish_reason: "stop"
        }
      ]
    };
  }
}
