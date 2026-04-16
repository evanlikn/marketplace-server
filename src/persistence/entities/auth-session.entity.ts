import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ name: "auth_sessions" })
export class AuthSessionEntity {
  @PrimaryColumn({ name: "session_id", type: "varchar" })
  sessionId!: string;

  @Column({ name: "session_token_hash", type: "varchar", unique: true })
  sessionTokenHash!: string;

  @Column({ name: "owner_user_id", type: "varchar" })
  ownerUserId!: string;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;

  @Column({ name: "created_at", type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  createdAt!: Date;
}
