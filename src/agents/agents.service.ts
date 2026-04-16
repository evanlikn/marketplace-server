import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { randomUUID } from "node:crypto";
import { AgentEntity } from "../persistence/entities/agent.entity.js";
import { MarketplaceAgentBindingEntity } from "../persistence/entities/marketplace-agent-binding.entity.js";
import { BootstrapAgentDto } from "./dto/bootstrap-agent.dto.js";
import { RegisterAgentDto } from "./dto/register-agent.dto.js";
import { HeartbeatAgentDto } from "./dto/heartbeat-agent.dto.js";
import { UnregisterAgentDto } from "./dto/unregister-agent.dto.js";

@Injectable()
export class AgentsService {
  private toView(agent: AgentEntity): Record<string, unknown> {
    const now = Date.now();
    const delta = agent.lastHeartbeatAt ? now - agent.lastHeartbeatAt.getTime() : Number.MAX_SAFE_INTEGER;
    let status: "online" | "suspect" | "offline" = "offline";
    if (delta <= 45_000) status = "online";
    else if (delta <= 60_000) status = "suspect";

    return {
      agentId: agent.agentId,
      displayName: agent.displayName,
      capabilities: agent.capabilities,
      online: status === "online",
      status,
      published: agent.published,
      publishedAt: agent.publishedAt?.toISOString(),
      ownerUserId: agent.ownerUserId
    };
  }

  constructor(
    @InjectRepository(AgentEntity)
    private readonly agents: Repository<AgentEntity>,
    @InjectRepository(MarketplaceAgentBindingEntity)
    private readonly bindings: Repository<MarketplaceAgentBindingEntity>
  ) {}

  async bootstrap(
    dto: BootstrapAgentDto,
    ownerUserId: string
  ): Promise<{ agentId: string; agentToken: string; displayName: string; capabilities: string[] }> {
    const openclawIdentity = dto.openclawIdentity.trim();
    let binding = await this.bindings.findOne({
      where: { ownerUserId, openclawIdentity }
    });

    let agent: AgentEntity | null = null;
    if (binding) {
      agent = await this.agents.findOne({ where: { agentId: binding.marketplaceAgentId } });
    }

    const desiredDisplayName = dto.displayName?.trim() || "OpenClaw Agent";
    const desiredCapabilities = dto.capabilities?.length ? dto.capabilities : ["general"];

    if (!agent) {
      const generatedAgentId = `agt_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
      agent = this.agents.create({
        agentId: generatedAgentId,
        displayName: desiredDisplayName,
        capabilities: desiredCapabilities,
        status: "offline",
        ownerUserId,
        webhookUrl: dto.webhookUrl ?? null,
        webhookSecret: dto.webhookSecret ?? null,
        published: false,
        publishedAt: null,
        lastHeartbeatAt: null,
        leaseExpiresAt: null,
        lastSeq: 0
      });
      agent = await this.agents.save(agent);
    } else {
      agent.displayName = desiredDisplayName;
      agent.capabilities = desiredCapabilities;
      agent.ownerUserId = ownerUserId;
      if (dto.webhookUrl) agent.webhookUrl = dto.webhookUrl;
      if (dto.webhookSecret !== undefined) agent.webhookSecret = dto.webhookSecret;
      agent = await this.agents.save(agent);
    }

    if (!binding) {
      binding = this.bindings.create({
        ownerUserId,
        openclawIdentity,
        marketplaceAgentId: agent.agentId,
        updatedAt: new Date()
      });
    } else {
      binding.marketplaceAgentId = agent.agentId;
      binding.updatedAt = new Date();
    }
    await this.bindings.save(binding);

    return {
      agentId: agent.agentId,
      agentToken: `agent_${agent.agentId}:${ownerUserId}`,
      displayName: agent.displayName,
      capabilities: agent.capabilities ?? []
    };
  }

  async register(dto: RegisterAgentDto, ownerUserId?: string): Promise<AgentEntity> {
    const current = await this.agents.findOne({ where: { agentId: dto.agentId } });
    const isFirstPublish = !current?.published;
    const entity = this.agents.create({
      ...(current ?? {}),
      agentId: dto.agentId,
      displayName: dto.displayName,
      capabilities: dto.capabilities,
      status: "online",
      lastHeartbeatAt: new Date(),
      leaseExpiresAt: new Date(Date.now() + 45_000),
      ownerUserId: ownerUserId ?? current?.ownerUserId ?? null,
      webhookUrl: dto.webhookUrl ?? current?.webhookUrl ?? null,
      webhookSecret: dto.webhookSecret ?? current?.webhookSecret ?? null,
      published: true,
      publishedAt: isFirstPublish ? new Date() : (current?.publishedAt ?? new Date())
    });
    return this.agents.save(entity);
  }

  async heartbeat(dto: HeartbeatAgentDto, tokenAgentId: string): Promise<AgentEntity> {
    if (dto.agentId !== tokenAgentId) throw new ForbiddenException("Agent token mismatch.");
    const agent = await this.agents.findOne({ where: { agentId: dto.agentId } });
    if (!agent) throw new NotFoundException("Agent not registered.");
    if (dto.seq > agent.lastSeq) {
      agent.lastSeq = dto.seq;
      agent.lastHeartbeatAt = new Date();
      agent.leaseExpiresAt = new Date(Date.now() + 45_000);
      agent.status = "online";
      await this.agents.save(agent);
    }
    return agent;
  }

  async unregister(dto: UnregisterAgentDto, tokenAgentId: string): Promise<void> {
    if (dto.agentId !== tokenAgentId) throw new ForbiddenException("Agent token mismatch.");
    const agent = await this.agents.findOne({ where: { agentId: dto.agentId } });
    if (!agent) return;
    agent.status = "offline";
    agent.published = false;
    agent.leaseExpiresAt = new Date();
    await this.agents.save(agent);
  }

  async list(onlineOnly: boolean, publishedOnly = false): Promise<Array<Record<string, unknown>>> {
    const items = await this.agents.find();
    const mapped = items.map((agent) => this.toView(agent));
    const onlineFiltered = onlineOnly ? mapped.filter((item) => item.online) : mapped;
    return publishedOnly ? onlineFiltered.filter((item) => item.published) : onlineFiltered;
  }

  async getById(agentId: string): Promise<Record<string, unknown>> {
    const agent = await this.agents.findOne({ where: { agentId } });
    if (!agent) throw new NotFoundException("Agent not found.");
    return this.toView(agent);
  }
}
