import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Pool } from "pg";

@Injectable()
export class PostgresService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/marketplace"
    });
  }

  async ping(): Promise<string> {
    try {
      await this.pool.query("SELECT 1");
      return "OK";
    } catch {
      return "UNAVAILABLE";
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
