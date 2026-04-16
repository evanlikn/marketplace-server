import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthService } from "../common/auth.service.js";
import { AuthSessionEntity } from "../persistence/entities/auth-session.entity.js";
import { UserEntity } from "../persistence/entities/user.entity.js";
import { AuthController } from "./auth.controller.js";
import { AuthFlowService } from "./auth.service.js";

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity, AuthSessionEntity])],
  providers: [AuthService, AuthFlowService],
  controllers: [AuthController],
  exports: [AuthFlowService]
})
export class AuthModule {}
