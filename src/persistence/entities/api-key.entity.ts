import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ name: "api_keys" })
export class ApiKeyEntity {
  @PrimaryGeneratedColumn("uuid", { name: "key_id" })
  keyId!: string;

  @Column({ name: "user_id", type: "varchar" })
  userId!: string;

  @Column({ name: "key_hash", type: "varchar", unique: true })
  keyHash!: string;

  @Column({ name: "key_prefix", type: "varchar" })
  keyPrefix!: string;

  @Column({ name: "revoked", type: "boolean", default: false })
  revoked!: boolean;
}
