/// <reference types="jest" />

import { BadRequestException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ChannelsService } from "./channels.service.js";
import type { AgentEntity } from "../persistence/entities/agent.entity.js";
import type { MarketplaceConversationEntity } from "../persistence/entities/marketplace-conversation.entity.js";
import type { MarketplaceMessageEntity } from "../persistence/entities/marketplace-message.entity.js";

type MockRepository = {
  create: jest.Mock;
  save: jest.Mock;
  find: jest.Mock;
  findOne: jest.Mock;
};

describe("ChannelsService", () => {
  let service: ChannelsService;
  let agentsRepo: MockRepository;
  let conversationsRepo: MockRepository;
  let messagesRepo: MockRepository;

  beforeEach(() => {
    agentsRepo = {
      create: jest.fn((input) => input),
      save: jest.fn(async (input) => input),
      find: jest.fn(async () => []),
      findOne: jest.fn(async () => null)
    };
    conversationsRepo = {
      create: jest.fn((input) => input),
      save: jest.fn(async (input) => ({
        ...(input as Record<string, unknown>),
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z")
      })),
      find: jest.fn(async () => []),
      findOne: jest.fn(async () => null)
    };
    messagesRepo = {
      create: jest.fn((input) => input),
      save: jest.fn(async (input) => ({
        ...(input as Record<string, unknown>),
        createdAt: new Date("2026-01-01T00:00:00.000Z")
      })),
      find: jest.fn(async () => []),
      findOne: jest.fn(async () => null)
    };
    service = new ChannelsService(agentsRepo as any, conversationsRepo as any, messagesRepo as any);
    global.fetch = jest.fn(async () => ({ ok: true })) as unknown as typeof fetch;
  });

  it("rejects unsupported channel id", async () => {
    await expect(
      service.sendMarketplaceMessage(
        {
          channelId: "unknown",
          conversationId: "conv-1",
          text: "hello"
        },
        { agentId: "agent-1" }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("saves marketplace message with agent identity", async () => {
    const result = await service.sendMarketplaceMessage(
      {
        channelId: "marketplace",
        conversationId: "conv-1",
        toUserId: "user-1",
        text: "hello world",
        inReplyToMessageId: "msg-0",
        routeSessionId: "session-1",
        metadata: { source: "test" }
      },
      { agentId: "agent-1", ownerUserId: "owner-1" }
    );

    expect(messagesRepo.create).toHaveBeenCalledTimes(1);
    expect(messagesRepo.save).toHaveBeenCalledTimes(1);
    expect(result.messageId).toMatch(/^mkt_/);
    expect(result.fromAgentId).toBe("agent-1");
    expect(result.conversationId).toBe("conv-1");
    expect(result.text).toBe("hello world");
  });

  it("lists conversation messages ordered by creation time", async () => {
    const rows: MarketplaceMessageEntity[] = [
      { messageId: "m1" } as MarketplaceMessageEntity,
      { messageId: "m2" } as MarketplaceMessageEntity
    ];
    messagesRepo.find.mockResolvedValueOnce(rows);

    const result = await service.listMarketplaceMessages("conv-2");

    expect(messagesRepo.find).toHaveBeenCalledWith({
      where: { conversationId: "conv-2" },
      order: { createdAt: "ASC" }
    });
    expect(result).toEqual(rows);
  });

  it("lists latest messages when conversation id absent", async () => {
    await service.listMarketplaceMessages();

    expect(messagesRepo.find).toHaveBeenCalledWith({
      order: { createdAt: "DESC" },
      take: 100
    });
  });

  it("dispatches inbound using conversation binding target", async () => {
    const boundAgent: AgentEntity = {
      agentId: "agent-bound",
      webhookUrl: "http://agent-bound/webhook",
      webhookSecret: "secret",
      lastHeartbeatAt: new Date(),
      capabilities: [],
      displayName: "Agent Bound",
      leaseExpiresAt: new Date(),
      lastSeq: 1,
      ownerUserId: "owner-1",
      status: "online",
      published: true,
      publishedAt: new Date()
    };
    const existingConversation: MarketplaceConversationEntity = {
      conversationId: "conv-bound",
      targetAgentId: "agent-bound",
      ownerUserId: "owner-1",
      createdAt: new Date(),
      updatedAt: new Date()
    };
    conversationsRepo.findOne.mockResolvedValueOnce(existingConversation);
    agentsRepo.findOne.mockResolvedValueOnce(boundAgent);

    const result = await service.dispatchInboundMarketplaceMessage(
      {
        conversationId: "conv-bound",
        userId: "user-1",
        text: "hello"
      },
      "owner-1"
    );

    expect(result.accepted).toBe(true);
    expect(result.targetAgentId).toBe("agent-bound");
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("lists conversations bound to owner user", async () => {
    conversationsRepo.find.mockResolvedValueOnce([
      {
        conversationId: "conv-1",
        targetAgentId: "agent-bound",
        ownerUserId: "owner-1",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-02T00:00:00.000Z")
      }
    ]);
    agentsRepo.find.mockResolvedValueOnce([
      {
        agentId: "agent-bound",
        displayName: "Agent Bound",
        capabilities: ["general"],
        published: true
      }
    ]);
    messagesRepo.find.mockResolvedValueOnce([
      {
        messageId: "m1",
        text: "latest message",
        fromAgentId: "agent-bound",
        createdAt: new Date("2026-01-02T00:00:01.000Z")
      }
    ]);

    const result = await service.listUserConversations("owner-1");
    expect(result).toHaveLength(1);
    expect(result[0].conversationId).toBe("conv-1");
    expect(result[0].targetAgentId).toBe("agent-bound");
  });
});
