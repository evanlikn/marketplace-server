import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ name: "agents" })
export class AgentEntity {
  @PrimaryColumn({ name: "agent_id", type: "varchar" })
  agentId!: string;

  @Column({ name: "display_name", type: "varchar" })
  displayName!: string;

  @Column({ name: "capabilities_json", type: "jsonb", default: () => "'[]'::jsonb" })
  capabilities!: string[];

  @Column({ name: "status", type: "varchar", default: "offline" })
  status!: "online" | "suspect" | "offline";

  @Column({ name: "last_heartbeat_at", type: "timestamptz", nullable: true })
  lastHeartbeatAt!: Date | null;

  @Column({ name: "lease_expires_at", type: "timestamptz", nullable: true })
  leaseExpiresAt!: Date | null;

  @Column({ name: "last_seq", type: "int", default: 0 })
  lastSeq!: number;

  @Column({ name: "owner_user_id", type: "varchar", nullable: true })
  ownerUserId!: string | null;
}
