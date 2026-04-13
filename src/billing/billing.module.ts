import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ApiKeyEntity } from "../persistence/entities/api-key.entity.js";
import { WalletEntity } from "../persistence/entities/wallet.entity.js";
import { BillingController } from "./billing.controller.js";
import { BillingService } from "./billing.service.js";
import { AuthService } from "../common/auth.service.js";

@Module({
  imports: [TypeOrmModule.forFeature([ApiKeyEntity, WalletEntity])],
  controllers: [BillingController],
  providers: [BillingService, AuthService],
  exports: [BillingService]
})
export class BillingModule {}
