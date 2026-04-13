import { Controller, Get } from "@nestjs/common";
import { RedisService } from "../services/redis.service.js";
import { PostgresService } from "../services/postgres.service.js";

@Controller("healthz")
export class HealthController {
  constructor(
    private readonly redis: RedisService,
    private readonly postgres: PostgresService
  ) {}

  @Get()
  async health(): Promise<Record<string, unknown>> {
    return {
      ok: true,
      redis: await this.redis.ping(),
      postgres: await this.postgres.ping()
    };
  }
}
