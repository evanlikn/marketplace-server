import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ name: "billing_wallets" })
export class WalletEntity {
  @PrimaryColumn({ name: "user_id", type: "varchar" })
  userId!: string;

  @Column({ name: "free_credits_remaining", type: "float", default: 10 })
  freeCreditsRemaining!: number;

  @Column({ name: "cash_balance", type: "float", default: 0 })
  cashBalance!: number;
}
