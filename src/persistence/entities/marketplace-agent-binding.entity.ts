import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Entity({ name: "marketplace_agent_bindings" })
@Index(["ownerUserId", "openclawIdentity"], { unique: true })
export class MarketplaceAgentBindingEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "owner_user_id", type: "varchar" })
  ownerUserId!: string;

  @Column({ name: "openclaw_identity", type: "varchar" })
  openclawIdentity!: string;

  @Column({ name: "marketplace_agent_id", type: "varchar" })
  marketplaceAgentId!: string;

  @Column({ name: "created_at", type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  createdAt!: Date;

  @Column({ name: "updated_at", type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updatedAt!: Date;
}
