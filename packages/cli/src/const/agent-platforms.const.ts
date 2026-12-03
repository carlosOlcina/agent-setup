import type { AgentPlatform } from "../interfaces/index.js";

export const AGENT_PLATFORMS = [
  "agents",
  "claude",
  "codex",
  "gemini",
  "opencode",
  "dsh",
  "junie",
  "cursor",
  "github",
] as const satisfies readonly AgentPlatform[];
