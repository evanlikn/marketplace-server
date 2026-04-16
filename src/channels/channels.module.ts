import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthModule } from "../auth/auth.module.js";
import { AuthService } from "../common/auth.service.js";
import { AgentEntity } from "../persistence/entities/agent.entity.js";
import { MarketplaceConversationEntity } from "../persistence/entities/marketplace-conversation.entity.js";
import { MarketplaceMessageEntity } from "../persistence/entities/marketplace-message.entity.js";
import { ChannelsController } from "./channels.controller.js";
import { ChannelsService } from "./channels.service.js";

@Module({
  imports: [TypeOrmModule.forFeature([AgentEntity, MarketplaceConversationEntity, MarketplaceMessageEntity]), AuthModule],
  controllers: [ChannelsController],
  providers: [ChannelsService, AuthService],
  exports: [ChannelsService]
})
export class ChannelsModule {}
