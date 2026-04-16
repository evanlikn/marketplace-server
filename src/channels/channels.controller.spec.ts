/// <reference types="jest" />

import { INestApplication, ValidationPipe } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, jest } from "@jest/globals";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { ChannelsController } from "./channels.controller.js";
import { ChannelsService } from "./channels.service.js";
import { AuthFlowService } from "../auth/auth.service.js";
import { AuthService } from "../common/auth.service.js";

describe("ChannelsController (unit)", () => {
  it("sends message through service and returns api payload", async () => {
    const channels = {
      sendMarketplaceMessage: jest.fn(async () => ({
        messageId: "mkt_1",
        conversationId: "conv-1",
        createdAt: new Date("2026-01-01T00:00:00.000Z")
      }))
    };
    const auth = {
      requireAgentToken: jest.fn(() => ({ agentId: "agent-1", ownerUserId: "owner-1" }))
    };
    const flows = { resolveUserIdFromSessionCookie: jest.fn(async () => "user-1") };
    const controller = new ChannelsController(channels as any, auth as any, flows as any);

    const result = await controller.sendMarketplaceMessage("Bearer agent_agent-1:owner-1", {
      channelId: "marketplace",
      conversationId: "conv-1",
      text: "hello"
    });

    expect(auth.requireAgentToken).toHaveBeenCalled();
    expect(channels.sendMarketplaceMessage).toHaveBeenCalled();
    expect(result).toEqual({
      ok: true,
      messageId: "mkt_1",
      conversationId: "conv-1",
      createdAt: "2026-01-01T00:00:00.000Z"
    });
  });

  it("dispatches inbound message through user auth", async () => {
    const channels = {
      dispatchInboundMarketplaceMessage: jest.fn(async () => ({
        accepted: true,
        conversationId: "conv-1",
        targetAgentId: "agent-1"
      }))
    };
    const auth = {
      requireUserToken: jest.fn(() => "user-1")
    };
    const flows = { resolveUserIdFromSessionCookie: jest.fn(async () => "user-1") };
    const controller = new ChannelsController(channels as any, auth as any, flows as any);

    const result = await controller.inboundMarketplaceMessage("Bearer user_user-1", undefined, {
      conversationId: "conv-1",
      userId: "u-1",
      text: "hi"
    });

    expect(auth.requireUserToken).toHaveBeenCalled();
    expect(channels.dispatchInboundMarketplaceMessage).toHaveBeenCalledWith(
      expect.objectContaining({ conversationId: "conv-1" }),
      "user-1"
    );
    expect(result.accepted).toBe(true);
  });

  it("lists user conversations through user auth", async () => {
    const channels = {
      listUserConversations: jest.fn(async () => [{ conversationId: "conv-1" }])
    };
    const auth = {
      requireUserToken: jest.fn(() => "user-1")
    };
    const flows = { resolveUserIdFromSessionCookie: jest.fn(async () => "user-1") };
    const controller = new ChannelsController(channels as any, auth as any, flows as any);

    const result = await controller.listUserConversations("Bearer user_user-1", undefined);
    expect(auth.requireUserToken).toHaveBeenCalled();
    expect(channels.listUserConversations).toHaveBeenCalledWith("user-1", undefined);
    expect(result.items).toHaveLength(1);
  });
});

describe("ChannelsController (integration)", () => {
  let app: INestApplication;

  const channelsMock = {
    dispatchInboundMarketplaceMessage: jest.fn(async () => ({
      accepted: true,
      conversationId: "conv-int",
      targetAgentId: "agent-int"
    })),
    sendMarketplaceMessage: jest.fn(async (_dto, _token) => ({
      messageId: "mkt_integration",
      conversationId: "conv-int",
      fromAgentId: "agent-int",
      toUserId: "user-int",
      text: "integration text",
      inReplyToMessageId: null,
      routeSessionId: null,
      metadata: { source: "integration" },
      createdAt: new Date("2026-01-02T00:00:00.000Z")
    })),
    listMarketplaceMessages: jest.fn(async () => [
      {
        messageId: "mkt_list",
        conversationId: "conv-int",
        fromAgentId: "agent-int",
        toUserId: "user-int",
        text: "listed",
        inReplyToMessageId: null,
        routeSessionId: null,
        metadata: { source: "integration" },
        createdAt: new Date("2026-01-02T00:00:00.000Z")
      }
    ]),
    listUserConversations: jest.fn(async () => [
      {
        conversationId: "conv-int",
        targetAgentId: "agent-int"
      }
    ])
  };

  const authMock = {
    requireUserToken: jest.fn((auth?: string) => {
      if (!auth || !auth.startsWith("Bearer user_")) throw new Error("bad auth");
      return "user-int";
    }),
    requireAgentToken: jest.fn((auth?: string) => {
      if (!auth || !auth.startsWith("Bearer agent_")) throw new Error("bad auth");
      return { agentId: "agent-int", ownerUserId: "owner-int" };
    })
  };
  const flowsMock = {
    resolveUserIdFromSessionCookie: jest.fn(async () => "user-int")
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ChannelsController],
      providers: [
        { provide: ChannelsService, useValue: channelsMock },
        { provide: AuthService, useValue: authMock },
        { provide: AuthFlowService, useValue: flowsMock }
      ]
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true
      })
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("accepts valid POST payload", async () => {
    await request(app.getHttpServer())
      .post("/api/channels/marketplace/messages")
      .set("authorization", "Bearer agent_agent-int:owner-int")
      .send({
        channelId: "marketplace",
        conversationId: "conv-int",
        text: "hello integration"
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.ok).toBe(true);
        expect(res.body.messageId).toBe("mkt_integration");
        expect(res.body.conversationId).toBe("conv-int");
      });
  });

  it("rejects invalid POST payload", async () => {
    await request(app.getHttpServer())
      .post("/api/channels/marketplace/messages")
      .set("authorization", "Bearer agent_agent-int:owner-int")
      .send({
        channelId: "marketplace",
        conversationId: "conv-int"
      })
      .expect(400);
  });

  it("returns mapped response for GET list", async () => {
    await request(app.getHttpServer())
      .get("/api/channels/marketplace/messages")
      .query({ conversationId: "conv-int" })
      .expect(200)
      .expect((res) => {
        expect(Array.isArray(res.body.items)).toBe(true);
        expect(res.body.items[0].messageId).toBe("mkt_list");
      });
  });

  it("accepts inbound dispatch payload", async () => {
    await request(app.getHttpServer())
      .post("/api/channels/marketplace/inbound")
      .set("authorization", "Bearer user_user-int")
      .send({
        conversationId: "conv-int",
        userId: "user-int",
        text: "hello from marketplace user"
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.accepted).toBe(true);
        expect(res.body.targetAgentId).toBe("agent-int");
      });
  });

  it("returns user-bound conversations", async () => {
    await request(app.getHttpServer())
      .get("/api/channels/marketplace/conversations")
      .set("authorization", "Bearer user_user-int")
      .expect(200)
      .expect((res) => {
        expect(Array.isArray(res.body.items)).toBe(true);
        expect(res.body.items[0].conversationId).toBe("conv-int");
      });
  });
});
