import { Injectable } from "@nestjs/common";
import { AgentsService } from "../agents/agents.service.js";

@Injectable()
export class ProxyService {
  constructor(private readonly agents: AgentsService) {}

  async listModels(): Promise<Array<Record<string, unknown>>> {
    const items = await this.agents.list(false);
    return [
      ...items.map((item) => ({
        id: `marketplace-agent/${String(item.agentId)}`,
        object: "model",
        owned_by: "marketplace-agent"
      })),
      { id: "marketplace-router/default", object: "model", owned_by: "marketplace-router" }
    ];
  }

  async resolveTargetAgent(model: string): Promise<string> {
    if (model.startsWith("marketplace-agent/")) {
      return model.replace("marketplace-agent/", "");
    }
    const online = await this.agents.list(true);
    const first = online.at(0);
    if (!first) {
      throw new Error("ROUTER_NO_CANDIDATE");
    }
    return String(first.agentId);
  }
}
