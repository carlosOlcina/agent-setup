import type { SddAgentName } from "../interfaces/index.js";

export const SDD_AGENTS = [
  "leader",
  "spec_author",
  "implementer",
  "reviewer",
  "commiter",
] as const satisfies readonly SddAgentName[];
