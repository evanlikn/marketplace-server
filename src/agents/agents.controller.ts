import { Body, Controller, Get, Headers, Param, Post, Query } from "@nestjs/common";
import { AgentsService } from "./agents.service.js";
import { BootstrapAgentDto } from "./dto/bootstrap-agent.dto.js";
import { RegisterAgentDto } from "./dto/register-agent.dto.js";
import { HeartbeatAgentDto } from "./dto/heartbeat-agent.dto.js";
import { UnregisterAgentDto } from "./dto/unregister-agent.dto.js";
import { AuthService } from "../common/auth.service.js";

@Controller("api/agents")
export class AgentsController {
  constructor(
    private readonly agents: AgentsService,
    private readonly auth: AuthService
  ) {}

  @Post("bootstrap")
  async bootstrap(
    @Headers("authorization") authorization: string | undefined,
    @Body() dto: BootstrapAgentDto
  ): Promise<Record<string, unknown>> {
    const ownerUserId = this.auth.requireUserToken(authorization);
    const bootstrap = await this.agents.bootstrap(dto, ownerUserId);
    return { ok: true, bootstrap };
  }

  @Post("register")
  async register(
    @Headers("authorization") authorization: string | undefined,
    @Body() dto: RegisterAgentDto
  ): Promise<Record<string, unknown>> {
    const token = this.auth.requireAgentToken(authorization);
    const entity = await this.agents.register(dto, token.ownerUserId);
    return {
      ok: true,
      agent: { agentId: entity.agentId, leaseExpiresAt: entity.leaseExpiresAt?.toISOString() },
      heartbeat: { intervalSec: 15, timeoutSec: 45 }
    };
  }

  @Post("heartbeat")
  async heartbeat(
    @Headers("authorization") authorization: string | undefined,
    @Body() dto: HeartbeatAgentDto
  ): Promise<Record<string, unknown>> {
    const token = this.auth.requireAgentToken(authorization);
    const entity = await this.agents.heartbeat(dto, token.agentId);
    return { ok: true, leaseExpiresAt: entity.leaseExpiresAt?.toISOString() };
  }

  @Post("unregister")
  async unregister(
    @Headers("authorization") authorization: string | undefined,
    @Body() dto: UnregisterAgentDto
  ): Promise<Record<string, unknown>> {
    const token = this.auth.requireAgentToken(authorization);
    await this.agents.unregister(dto, token.agentId);
    return { ok: true };
  }

  @Get()
  async list(
    @Query("onlineOnly") onlineOnly = "false",
    @Query("publishedOnly") publishedOnly = "false"
  ): Promise<Record<string, unknown>> {
    return { items: await this.agents.list(onlineOnly === "true", publishedOnly === "true") };
  }

  @Get(":agentId")
  async getById(@Param("agentId") agentId: string): Promise<Record<string, unknown>> {
    return this.agents.getById(agentId);
  }
}
