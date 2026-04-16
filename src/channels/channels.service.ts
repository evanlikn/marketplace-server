import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { randomUUID } from "node:crypto";
import { AgentEntity } from "../persistence/entities/agent.entity.js";
import { MarketplaceConversationEntity } from "../persistence/entities/marketplace-conversation.entity.js";
import { MarketplaceMessageEntity } from "../persistence/entities/marketplace-message.entity.js";
import { InboundMarketplaceMessageDto } from "./dto/inbound-marketplace-message.dto.js";
import { SendMarketplaceMessageDto } from "./dto/send-marketplace-message.dto.js";

@Injectable()
export class ChannelsService {
  constructor(
    @InjectRepository(AgentEntity)
    private readonly agents: Repository<AgentEntity>,
    @InjectRepository(MarketplaceConversationEntity)
    private readonly conversations: Repository<MarketplaceConversationEntity>,
    @InjectRepository(MarketplaceMessageEntity)
    private readonly messages: Repository<MarketplaceMessageEntity>
  ) {}

  private isAgentOnline(agent: AgentEntity): boolean {
    if (!agent.lastHeartbeatAt) return false;
    return Date.now() - agent.lastHeartbeatAt.getTime() <= 45_000;
  }

  private async selectTargetAgent(
    dto: InboundMarketplaceMessageDto,
    ownerUserId?: string
  ): Promise<{ agent: AgentEntity; conversation: MarketplaceConversationEntity }> {
    const existing = await this.conversations.findOne({ where: { conversationId: dto.conversationId } });

    let targetId = dto.targetAgentId ?? existing?.targetAgentId;
    let agent: AgentEntity | null = null;

    if (targetId) {
      agent = await this.agents.findOne({ where: { agentId: targetId } });
      if (!agent) throw new NotFoundException(`Agent not found: ${targetId}`);
      if (!agent.published) throw new ServiceUnavailableException(`Agent not published: ${targetId}`);
      if (!this.isAgentOnline(agent)) throw new ServiceUnavailableException(`Agent offline: ${targetId}`);
    } else {
      const allAgents = await this.agents.find();
      const online = allAgents.filter((item) => item.published && this.isAgentOnline(item) && Boolean(item.webhookUrl));
      const picked = online.at(0);
      if (!picked) throw new ServiceUnavailableException("No online agent available for marketplace channel.");
      agent = picked;
      targetId = picked.agentId;
    }

    if (!agent.webhookUrl) {
      throw new ServiceUnavailableException(`Agent missing webhookUrl: ${agent.agentId}`);
    }

    const conversation = this.conversations.create({
      ...(existing ?? {}),
      conversationId: dto.conversationId,
      targetAgentId: targetId,
      ownerUserId: ownerUserId ?? existing?.ownerUserId ?? null,
      updatedAt: new Date()
    });
    const saved = await this.conversations.save(conversation);
    return { agent, conversation: saved };
  }

  async dispatchInboundMarketplaceMessage(
    dto: InboundMarketplaceMessageDto,
    ownerUserId?: string
  ): Promise<{ conversationId: string; targetAgentId: string; accepted: boolean }> {
    const { agent, conversation } = await this.selectTargetAgent(dto, ownerUserId);
    const webhookUrl = agent.webhookUrl as string;
    const inboundMessageId = `in_${randomUUID()}`;

    const inboundEntity = this.messages.create({
      messageId: inboundMessageId,
      conversationId: dto.conversationId,
      fromAgentId: null,
      toUserId: dto.userId,
      text: dto.text,
      inReplyToMessageId: null,
      routeSessionId: null,
      metadata: {
        ...(dto.metadata ?? {}),
        source: "marketplace-user",
        ownerUserId: ownerUserId ?? null
      }
    });
    await this.messages.save(inboundEntity);

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(agent.webhookSecret ? { "x-marketplace-signature": agent.webhookSecret } : {})
      },
      body: JSON.stringify({
        messageId: inboundMessageId,
        conversationId: dto.conversationId,
        userId: dto.userId,
        text: dto.text,
        metadata: {
          ...(dto.metadata ?? {}),
          source: "marketplace-server",
          targetAgentId: agent.agentId
        }
      })
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new ServiceUnavailableException(
        `Failed dispatch to agent webhook ${agent.agentId}: ${response.status} ${response.statusText} ${body}`.trim()
      );
    }

    return {
      accepted: true,
      conversationId: conversation.conversationId,
      targetAgentId: conversation.targetAgentId
    };
  }

  async sendMarketplaceMessage(
    dto: SendMarketplaceMessageDto,
    token: { agentId: string; ownerUserId?: string }
  ): Promise<MarketplaceMessageEntity> {
    if (dto.channelId !== "marketplace") {
      throw new BadRequestException("Unsupported channelId. Only 'marketplace' is allowed.");
    }

    const entity = this.messages.create({
      messageId: `mkt_${randomUUID()}`,
      conversationId: dto.conversationId,
      fromAgentId: token.agentId,
      toUserId: dto.toUserId ?? null,
      text: dto.text,
      inReplyToMessageId: dto.inReplyToMessageId ?? null,
      routeSessionId: dto.routeSessionId ?? null,
      metadata: dto.metadata ?? {}
    });

    return this.messages.save(entity);
  }

  async listMarketplaceMessages(conversationId?: string): Promise<MarketplaceMessageEntity[]> {
    if (conversationId) {
      return this.messages.find({
        where: { conversationId },
        order: { createdAt: "ASC" }
      });
    }
    return this.messages.find({
      order: { createdAt: "DESC" },
      take: 100
    });
  }

  async listUserConversations(
    ownerUserId: string,
    targetAgentId?: string
  ): Promise<Array<Record<string, unknown>>> {
    const conversations = await this.conversations.find({ where: { ownerUserId } });
    const filtered = targetAgentId
      ? conversations.filter((item) => item.targetAgentId === targetAgentId)
      : conversations;

    const sorted = filtered.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    const agents = await this.agents.find();
    const agentMap = new Map(agents.map((agent) => [agent.agentId, agent]));

    const result: Array<Record<string, unknown>> = [];
    for (const conversation of sorted) {
      const latest = await this.messages.find({
        where: { conversationId: conversation.conversationId },
        order: { createdAt: "DESC" },
        take: 1
      });
      const agent = agentMap.get(conversation.targetAgentId);
      result.push({
        conversationId: conversation.conversationId,
        targetAgentId: conversation.targetAgentId,
        ownerUserId: conversation.ownerUserId,
        updatedAt: conversation.updatedAt.toISOString(),
        createdAt: conversation.createdAt.toISOString(),
        targetAgent: agent
          ? {
              agentId: agent.agentId,
              displayName: agent.displayName,
              capabilities: agent.capabilities,
              published: agent.published
            }
          : null,
        lastMessage: latest[0]
          ? {
              messageId: latest[0].messageId,
              text: latest[0].text,
              fromAgentId: latest[0].fromAgentId,
              createdAt: latest[0].createdAt.toISOString()
            }
          : null
      });
    }

    return result;
  }
}
