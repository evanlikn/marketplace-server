import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { randomUUID } from "node:crypto";
import { ApiKeyEntity } from "../persistence/entities/api-key.entity.js";
import { WalletEntity } from "../persistence/entities/wallet.entity.js";
import { AuthService } from "../common/auth.service.js";

@Injectable()
export class BillingService {
  constructor(
    @InjectRepository(ApiKeyEntity)
    private readonly apiKeys: Repository<ApiKeyEntity>,
    @InjectRepository(WalletEntity)
    private readonly wallets: Repository<WalletEntity>,
    private readonly auth: AuthService
  ) {}

  requireUserToken(authHeader?: string): string {
    return this.auth.requireUserToken(authHeader);
  }

  async createApiKey(userId: string): Promise<{ keyId: string; apiKeyPlaintext: string; createdAt: string }> {
    const plain = `mk_${randomUUID().replaceAll("-", "")}`;
    const entity = this.apiKeys.create({
      userId,
      keyHash: this.auth.hashApiKey(plain),
      keyPrefix: plain.slice(0, 10),
      revoked: false
    });
    const saved = await this.apiKeys.save(entity);
    await this.ensureWallet(userId);
    return { keyId: saved.keyId, apiKeyPlaintext: plain, createdAt: new Date().toISOString() };
  }

  async validateApiKey(authHeader?: string): Promise<ApiKeyEntity> {
    const token = this.auth.requireApiKeyToken(authHeader);
    const key = await this.apiKeys.findOne({ where: { keyHash: this.auth.hashApiKey(token) } });
    const active = this.auth.ensureApiKeyActive(key);
    return active;
  }

  async wallet(userId: string): Promise<WalletEntity> {
    return this.ensureWallet(userId);
  }

  async recharge(userId: string, amount: number): Promise<{ ok: true; balance: number }> {
    const wallet = await this.ensureWallet(userId);
    wallet.cashBalance += amount;
    await this.wallets.save(wallet);
    return { ok: true, balance: wallet.cashBalance };
  }

  async charge(userId: string, amount: number): Promise<void> {
    const wallet = await this.ensureWallet(userId);
    if (wallet.freeCreditsRemaining >= amount) {
      wallet.freeCreditsRemaining -= amount;
      await this.wallets.save(wallet);
      return;
    }
    const remaining = amount - wallet.freeCreditsRemaining;
    wallet.freeCreditsRemaining = 0;
    if (wallet.cashBalance < remaining) {
      throw new ForbiddenException("INSUFFICIENT_QUOTA");
    }
    wallet.cashBalance -= remaining;
    await this.wallets.save(wallet);
  }

  private async ensureWallet(userId: string): Promise<WalletEntity> {
    const existing = await this.wallets.findOne({ where: { userId } });
    if (existing) return existing;
    const created = this.wallets.create({ userId, freeCreditsRemaining: 10, cashBalance: 0 });
    return this.wallets.save(created);
  }
}
