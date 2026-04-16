import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AgentEntity } from "../persistence/entities/agent.entity.js";
import { ApiKeyEntity } from "../persistence/entities/api-key.entity.js";
import { MarketplaceAgentBindingEntity } from "../persistence/entities/marketplace-agent-binding.entity.js";
import { MarketplaceConversationEntity } from "../persistence/entities/marketplace-conversation.entity.js";
import { MarketplaceMessageEntity } from "../persistence/entities/marketplace-message.entity.js";
import { AuthSessionEntity } from "../persistence/entities/auth-session.entity.js";
import { UserEntity } from "../persistence/entities/user.entity.js";
import { WalletEntity } from "../persistence/entities/wallet.entity.js";
import { AgentsModule } from "../agents/agents.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { BillingModule } from "../billing/billing.module.js";
import { ChannelsModule } from "../channels/channels.module.js";
import { ProxyModule } from "../proxy/proxy.module.js";
import { HealthModule } from "../health/health.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: "postgres",
      url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/marketplace",
      entities: [
        AgentEntity,
        ApiKeyEntity,
        WalletEntity,
        MarketplaceAgentBindingEntity,
        MarketplaceConversationEntity,
        MarketplaceMessageEntity,
        UserEntity,
        AuthSessionEntity
      ],
      synchronize: true
    }),
    AgentsModule,
    AuthModule,
    BillingModule,
    ChannelsModule,
    ProxyModule,
    HealthModule
  ]
})
export class AppModule {}
