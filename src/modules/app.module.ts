import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AgentEntity } from "../persistence/entities/agent.entity.js";
import { ApiKeyEntity } from "../persistence/entities/api-key.entity.js";
import { WalletEntity } from "../persistence/entities/wallet.entity.js";
import { AgentsModule } from "../agents/agents.module.js";
import { BillingModule } from "../billing/billing.module.js";
import { ProxyModule } from "../proxy/proxy.module.js";
import { HealthModule } from "../health/health.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: "postgres",
      url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/marketplace",
      entities: [AgentEntity, ApiKeyEntity, WalletEntity],
      synchronize: true
    }),
    AgentsModule,
    BillingModule,
    ProxyModule,
    HealthModule
  ]
})
export class AppModule {}
