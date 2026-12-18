export const PLATFORM_IDS = [
  "agents",
  "claude",
  "codex",
  "gemini",
  "opencode",
  "dsh",
  "junie",
  "cursor",
  "github",
] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];
