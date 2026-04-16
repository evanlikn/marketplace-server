import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ name: "marketplace_messages" })
export class MarketplaceMessageEntity {
  @PrimaryColumn({ name: "message_id", type: "varchar" })
  messageId!: string;

  @Column({ name: "conversation_id", type: "varchar" })
  conversationId!: string;

  @Column({ name: "from_agent_id", type: "varchar", nullable: true })
  fromAgentId!: string | null;

  @Column({ name: "to_user_id", type: "varchar", nullable: true })
  toUserId!: string | null;

  @Column({ name: "text", type: "text" })
  text!: string;

  @Column({ name: "in_reply_to_message_id", type: "varchar", nullable: true })
  inReplyToMessageId!: string | null;

  @Column({ name: "route_session_id", type: "varchar", nullable: true })
  routeSessionId!: string | null;

  @Column({ name: "metadata_json", type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;

  @Column({ name: "created_at", type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  createdAt!: Date;
}
