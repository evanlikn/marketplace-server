import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller.js";
import { RedisService } from "../services/redis.service.js";
import { PostgresService } from "../services/postgres.service.js";

@Module({
  controllers: [HealthController],
  providers: [RedisService, PostgresService]
})
export class HealthModule {}
