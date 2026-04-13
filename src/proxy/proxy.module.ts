import { Module } from "@nestjs/common";
import { ProxyController } from "./proxy.controller.js";
import { ProxyService } from "./proxy.service.js";
import { BillingModule } from "../billing/billing.module.js";
import { AgentsModule } from "../agents/agents.module.js";

@Module({
  imports: [BillingModule, AgentsModule],
  controllers: [ProxyController],
  providers: [ProxyService]
})
export class ProxyModule {}
