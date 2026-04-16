import { Injectable, UnauthorizedException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { compare, hash } from "bcrypt";
import { createHash, randomUUID } from "node:crypto";
import { Repository } from "typeorm";
import { AuthSessionEntity } from "../persistence/entities/auth-session.entity.js";
import { UserEntity } from "../persistence/entities/user.entity.js";

type DeviceFlowState = {
  deviceCode: string;
  userCode: string;
  createdAt: number;
  expiresAt: number;
  status: "pending" | "authorized" | "denied";
  ownerUserId?: string;
};

type RefreshSession = {
  refreshToken: string;
  ownerUserId: string;
  expiresAt: number;
};

@Injectable()
export class AuthFlowService {
  private readonly deviceFlows = new Map<string, DeviceFlowState>();
  private readonly refreshSessions = new Map<string, RefreshSession>();
  static readonly SESSION_COOKIE_NAME = "marketplace_session";

  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(AuthSessionEntity)
    private readonly sessions: Repository<AuthSessionEntity>
  ) {}

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [key, value] of this.deviceFlows.entries()) {
      if (value.expiresAt <= now) this.deviceFlows.delete(key);
    }
    for (const [key, value] of this.refreshSessions.entries()) {
      if (value.expiresAt <= now) this.refreshSessions.delete(key);
    }
  }

  startDeviceFlow(baseUrl: string): {
    deviceCode: string;
    userCode: string;
    verificationUrl: string;
    intervalSec: number;
    expiresInSec: number;
  } {
    this.cleanupExpired();
    const now = Date.now();
    const expiresInSec = 300;
    const deviceCode = randomUUID();
    const userCode = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
    this.deviceFlows.set(deviceCode, {
      deviceCode,
      userCode,
      createdAt: now,
      expiresAt: now + expiresInSec * 1000,
      status: "pending"
    });
    return {
      deviceCode,
      userCode,
      verificationUrl: `${baseUrl.replace(/\/+$/, "")}/auth/device?user_code=${encodeURIComponent(userCode)}`,
      intervalSec: 2,
      expiresInSec
    };
  }

  approveDeviceFlow(userCode: string, ownerUserId: string): void {
    this.cleanupExpired();
    const flow = Array.from(this.deviceFlows.values()).find((item) => item.userCode === userCode.toUpperCase().trim());
    if (!flow) throw new UnauthorizedException("Device code not found or expired.");
    flow.status = "authorized";
    flow.ownerUserId = ownerUserId;
  }

  pollDeviceFlow(deviceCode: string): { status: "pending" | "authorized" | "denied"; auth?: AuthTokenPayload } {
    this.cleanupExpired();
    const flow = this.deviceFlows.get(deviceCode);
    if (!flow) throw new UnauthorizedException("Device flow not found or expired.");
    if (flow.status !== "authorized" || !flow.ownerUserId) return { status: flow.status };
    const auth = this.issueTokens(flow.ownerUserId);
    this.deviceFlows.delete(deviceCode);
    return { status: "authorized", auth };
  }

  refreshAuth(refreshToken: string): AuthTokenPayload {
    this.cleanupExpired();
    const session = this.refreshSessions.get(refreshToken);
    if (!session) throw new UnauthorizedException("Invalid refresh token.");
    return this.issueTokens(session.ownerUserId, refreshToken);
  }

  async loginWithPassword(username: string, password: string): Promise<{ auth: AuthTokenPayload; sessionToken: string }> {
    const normalized = username.trim();
    if (!normalized) throw new UnauthorizedException("username is required.");
    await this.ensureDefaultDevUser();
    const user = await this.users.findOne({
      where: { username: normalized }
    });
    if (!user) throw new UnauthorizedException("Invalid username or password.");
    const matched = await compare(password, user.passwordHash);
    if (!matched) throw new UnauthorizedException("Invalid username or password.");
    const auth = this.issueTokens(user.userId);
    const sessionToken = await this.createSession(user.userId);
    return { auth, sessionToken };
  }

  async resolveUserIdFromSessionCookie(cookieHeader: string | undefined): Promise<string> {
    const sessionToken = this.readSessionCookie(cookieHeader);
    if (!sessionToken) throw new UnauthorizedException("Login session required.");
    const hashValue = this.hashSessionToken(sessionToken);
    const session = await this.sessions.findOne({ where: { sessionTokenHash: hashValue } });
    if (!session || session.expiresAt.getTime() <= Date.now()) {
      if (session) await this.sessions.delete({ sessionId: session.sessionId });
      throw new UnauthorizedException("Login session expired.");
    }
    return session.ownerUserId;
  }

  async logoutBySessionCookie(cookieHeader: string | undefined): Promise<void> {
    const sessionToken = this.readSessionCookie(cookieHeader);
    if (!sessionToken) return;
    await this.sessions.delete({ sessionTokenHash: this.hashSessionToken(sessionToken) });
  }

  private readSessionCookie(cookieHeader: string | undefined): string | undefined {
    if (!cookieHeader?.trim()) return undefined;
    const entries = cookieHeader.split(";").map((part) => part.trim());
    const target = `${AuthFlowService.SESSION_COOKIE_NAME}=`;
    const found = entries.find((entry) => entry.startsWith(target));
    if (!found) return undefined;
    const raw = found.slice(target.length).trim();
    return raw ? decodeURIComponent(raw) : undefined;
  }

  private hashSessionToken(sessionToken: string): string {
    return createHash("sha256").update(sessionToken).digest("hex");
  }

  private async createSession(ownerUserId: string): Promise<string> {
    await this.clearExpiredSessions();
    const rawToken = randomUUID().replace(/-/g, "");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
    const entity = this.sessions.create({
      sessionId: `sess_${randomUUID().replace(/-/g, "")}`,
      sessionTokenHash: this.hashSessionToken(rawToken),
      ownerUserId,
      expiresAt
    });
    await this.sessions.save(entity);
    return rawToken;
  }

  private async clearExpiredSessions(): Promise<void> {
    await this.sessions
      .createQueryBuilder()
      .delete()
      .where("expires_at <= NOW()")
      .execute();
  }

  private async ensureDefaultDevUser(): Promise<void> {
    const count = await this.users.count();
    if (count > 0) return;
    const passwordHash = await hash("demo123", 10);
    await this.users.save(
      this.users.create({
        userId: "demo",
        username: "demo",
        passwordHash
      })
    );
  }

  private issueTokens(ownerUserId: string, keepRefreshToken?: string): AuthTokenPayload {
    const now = Date.now();
    const accessExpiresInSec = 60 * 60 * 24;
    const refreshExpiresInSec = 60 * 60 * 24 * 30;
    const nonce = randomUUID().replace(/-/g, "").slice(0, 16);
    const ownerToken = `user_${ownerUserId}:${nonce}`;
    const refreshToken = keepRefreshToken ?? `rft_${randomUUID().replace(/-/g, "")}`;

    this.refreshSessions.set(refreshToken, {
      refreshToken,
      ownerUserId,
      expiresAt: now + refreshExpiresInSec * 1000
    });

    return {
      ownerToken,
      ownerUserId,
      refreshToken,
      expiresAt: new Date(now + accessExpiresInSec * 1000).toISOString()
    };
  }
}

export type AuthTokenPayload = {
  ownerToken: string;
  ownerUserId: string;
  refreshToken: string;
  expiresAt: string;
};
