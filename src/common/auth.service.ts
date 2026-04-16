import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { ApiKeyEntity } from "../persistence/entities/api-key.entity.js";

@Injectable()
export class AuthService {
  requireUserToken(auth?: string): string {
    const token = auth?.replace("Bearer ", "");
    if (!token || !token.startsWith("user_")) {
      throw new UnauthorizedException("User token required.");
    }
    const payload = token.slice("user_".length);
    const [ownerUserId] = payload.split(":");
    if (!ownerUserId) throw new UnauthorizedException("Invalid user token.");
    return ownerUserId;
  }

  requireAgentToken(auth?: string): { agentId: string; ownerUserId?: string } {
    const token = auth?.replace("Bearer ", "");
    if (!token || !token.startsWith("agent_")) {
      throw new UnauthorizedException("Agent token required.");
    }
    const [agentId, ownerUserId] = token.slice("agent_".length).split(":");
    if (!agentId) throw new UnauthorizedException("Invalid agent token.");
    return { agentId, ownerUserId };
  }

  hashApiKey(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  requireApiKeyToken(auth?: string): string {
    const token = auth?.replace("Bearer ", "");
    if (!token) throw new UnauthorizedException("API key required.");
    return token;
  }

  ensureApiKeyActive(key?: ApiKeyEntity | null): ApiKeyEntity {
    if (!key) throw new UnauthorizedException("Invalid API key.");
    if (key.revoked) throw new ForbiddenException("API key revoked.");
    return key;
  }
}
