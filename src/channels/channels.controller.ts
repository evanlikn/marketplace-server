import { Body, Controller, Get, Headers, Post, Query } from "@nestjs/common";
import { AuthService } from "../common/auth.service.js";
import { AuthFlowService } from "../auth/auth.service.js";
import { ChannelsService } from "./channels.service.js";
import { InboundMarketplaceMessageDto } from "./dto/inbound-marketplace-message.dto.js";
import { SendMarketplaceMessageDto } from "./dto/send-marketplace-message.dto.js";

@Controller("api/channels")
export class ChannelsController {
  constructor(
    private readonly channels: ChannelsService,
    private readonly auth: AuthService,
    private readonly flows: AuthFlowService
  ) {}

  @Post("marketplace/inbound")
  async inboundMarketplaceMessage(
    @Headers("authorization") authorization: string | undefined,
    @Headers("cookie") cookieHeader: string | undefined,
    @Body() dto: InboundMarketplaceMessageDto
  ): Promise<Record<string, unknown>> {
    const userId =
      authorization?.trim() ? this.auth.requireUserToken(authorization) : await this.flows.resolveUserIdFromSessionCookie(cookieHeader);
    return this.channels.dispatchInboundMarketplaceMessage(dto, userId);
  }

  @Post("marketplace/messages")
  async sendMarketplaceMessage(
    @Headers("authorization") authorization: string | undefined,
    @Body() dto: SendMarketplaceMessageDto
  ): Promise<Record<string, unknown>> {
    const token = this.auth.requireAgentToken(authorization);
    const entity = await this.channels.sendMarketplaceMessage(dto, token);
    return {
      ok: true,
      messageId: entity.messageId,
      conversationId: entity.conversationId,
      createdAt: entity.createdAt.toISOString()
    };
  }

  @Get("marketplace/messages")
  async listMarketplaceMessages(@Query("conversationId") conversationId?: string): Promise<Record<string, unknown>> {
    const items = await this.channels.listMarketplaceMessages(conversationId);
    return {
      items: items.map((item) => ({
        messageId: item.messageId,
        conversationId: item.conversationId,
        fromAgentId: item.fromAgentId,
        toUserId: item.toUserId,
        text: item.text,
        inReplyToMessageId: item.inReplyToMessageId,
        routeSessionId: item.routeSessionId,
        metadata: item.metadata,
        createdAt: item.createdAt?.toISOString()
      }))
    };
  }

  @Get("marketplace/conversations")
  async listUserConversations(
    @Headers("authorization") authorization: string | undefined,
    @Headers("cookie") cookieHeader: string | undefined,
    @Query("targetAgentId") targetAgentId?: string
  ): Promise<Record<string, unknown>> {
    const userId =
      authorization?.trim() ? this.auth.requireUserToken(authorization) : await this.flows.resolveUserIdFromSessionCookie(cookieHeader);
    return {
      items: await this.channels.listUserConversations(userId, targetAgentId)
    };
  }
}
