import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ name: "marketplace_conversations" })
export class MarketplaceConversationEntity {
  @PrimaryColumn({ name: "conversation_id", type: "varchar" })
  conversationId!: string;

  @Column({ name: "target_agent_id", type: "varchar" })
  targetAgentId!: string;

  @Column({ name: "owner_user_id", type: "varchar", nullable: true })
  ownerUserId!: string | null;

  @Column({ name: "created_at", type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  createdAt!: Date;

  @Column({ name: "updated_at", type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updatedAt!: Date;
}
