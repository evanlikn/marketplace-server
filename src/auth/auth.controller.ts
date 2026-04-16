import { Body, Controller, Get, Headers, Post, Res } from "@nestjs/common";
import { AuthService } from "../common/auth.service.js";
import { AuthFlowService } from "./auth.service.js";

@Controller("api/auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly flows: AuthFlowService
  ) {}

  private resolveWebBaseUrl(host: string | undefined, forwardedProto: string | undefined): string {
    const configured = process.env.MARKETPLACE_WEB_BASE_URL?.trim();
    if (configured) return configured.replace(/\/+$/, "");
    const proto = forwardedProto?.split(",")[0]?.trim() || "http";
    return `${proto}://${host ?? "127.0.0.1:8787"}`;
  }

  @Post("device/start")
  start(
    @Headers("host") host: string | undefined,
    @Headers("x-forwarded-proto") forwardedProto: string | undefined
  ): Record<string, unknown> {
    const baseUrl = this.resolveWebBaseUrl(host, forwardedProto);
    const started = this.flows.startDeviceFlow(baseUrl);
    return { ok: true, ...started };
  }

  @Post("device/approve")
  async approve(
    @Headers("authorization") authorization: string | undefined,
    @Headers("cookie") cookieHeader: string | undefined,
    @Body() body: { userCode?: string }
  ): Promise<Record<string, unknown>> {
    const ownerUserId =
      authorization?.trim() ? this.auth.requireUserToken(authorization) : await this.flows.resolveUserIdFromSessionCookie(cookieHeader);
    if (!body?.userCode?.trim()) return { ok: false, message: "userCode is required." };
    this.flows.approveDeviceFlow(body.userCode, ownerUserId);
    return { ok: true };
  }

  @Post("device/poll")
  poll(@Body() body: { deviceCode?: string }): Record<string, unknown> {
    if (!body?.deviceCode?.trim()) return { ok: false, message: "deviceCode is required." };
    const result = this.flows.pollDeviceFlow(body.deviceCode);
    return { ok: true, ...result };
  }

  @Post("token/refresh")
  refresh(@Body() body: { refreshToken?: string }): Record<string, unknown> {
    if (!body?.refreshToken?.trim()) return { ok: false, message: "refreshToken is required." };
    const auth = this.flows.refreshAuth(body.refreshToken);
    return { ok: true, auth };
  }

  @Post("password/login")
  async loginWithPassword(
    @Body() body: { username?: string; password?: string },
    @Res({ passthrough: true }) response: any
  ): Promise<Record<string, unknown>> {
    if (!body?.username?.trim() || !body?.password) {
      return { ok: false, message: "username and password are required." };
    }
    const login = await this.flows.loginWithPassword(body.username, body.password);
    response.cookie(AuthFlowService.SESSION_COOKIE_NAME, login.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: 1000 * 60 * 60 * 24 * 7,
      path: "/"
    });
    return { ok: true, auth: login.auth, user: { userId: login.auth.ownerUserId } };
  }

  @Post("logout")
  async logout(
    @Headers("cookie") cookieHeader: string | undefined,
    @Res({ passthrough: true }) response: any
  ): Promise<Record<string, unknown>> {
    await this.flows.logoutBySessionCookie(cookieHeader);
    response.clearCookie(AuthFlowService.SESSION_COOKIE_NAME, { path: "/" });
    return { ok: true };
  }

  @Get("me")
  async me(@Headers("cookie") cookieHeader: string | undefined): Promise<Record<string, unknown>> {
    const ownerUserId = await this.flows.resolveUserIdFromSessionCookie(cookieHeader);
    return { ok: true, user: { userId: ownerUserId } };
  }
}
