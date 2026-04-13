import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AgentEntity } from "../persistence/entities/agent.entity.js";
import { RegisterAgentDto } from "./dto/register-agent.dto.js";
import { HeartbeatAgentDto } from "./dto/heartbeat-agent.dto.js";
import { UnregisterAgentDto } from "./dto/unregister-agent.dto.js";

@Injectable()
export class AgentsService {
  constructor(
    @InjectRepository(AgentEntity)
    private readonly agents: Repository<AgentEntity>
  ) {}

  async register(dto: RegisterAgentDto, ownerUserId?: string): Promise<AgentEntity> {
    const current = await this.agents.findOne({ where: { agentId: dto.agentId } });
    const entity = this.agents.create({
      ...(current ?? {}),
      agentId: dto.agentId,
      displayName: dto.displayName,
      capabilities: dto.capabilities,
      status: "online",
      lastHeartbeatAt: new Date(),
      leaseExpiresAt: new Date(Date.now() + 45_000),
      ownerUserId: ownerUserId ?? current?.ownerUserId ?? null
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
    await this.agents.delete({ agentId: dto.agentId });
  }

  async list(onlineOnly: boolean): Promise<Array<Record<string, unknown>>> {
    const items = await this.agents.find();
    const now = Date.now();
    const mapped = items.map((agent) => {
      const delta = agent.lastHeartbeatAt ? now - agent.lastHeartbeatAt.getTime() : Number.MAX_SAFE_INTEGER;
      let status: "online" | "suspect" | "offline" = "offline";
      if (delta <= 45_000) status = "online";
      else if (delta <= 60_000) status = "suspect";
      return {
        agentId: agent.agentId,
        displayName: agent.displayName,
        capabilities: agent.capabilities,
        online: status === "online",
        status
      };
    });
    return onlineOnly ? mapped.filter((item) => item.online) : mapped;
  }
}
