import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AgentEntity } from "../persistence/entities/agent.entity.js";
import { MarketplaceAgentBindingEntity } from "../persistence/entities/marketplace-agent-binding.entity.js";
import { AgentsService } from "./agents.service.js";
import { AgentsController } from "./agents.controller.js";
import { AuthService } from "../common/auth.service.js";

@Module({
  imports: [TypeOrmModule.forFeature([AgentEntity, MarketplaceAgentBindingEntity])],
  providers: [AgentsService, AuthService],
  controllers: [AgentsController],
  exports: [AgentsService]
})
export class AgentsModule {}
