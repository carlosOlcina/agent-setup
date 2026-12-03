import { CliUsageError } from "../../errors/index.js";
import type {
  AgentPlatform,
  PlatformInstallStrategyRegistry,
  PlatformStrategy,
} from "../../interfaces/index.js";
import { agentsStrategy } from "./strategies/agents.strategy.js";
import { claudeStrategy } from "./strategies/claude.strategy.js";
import { codexStrategy } from "./strategies/codex.strategy.js";
import { cursorStrategy } from "./strategies/cursor.strategy.js";
import { dshStrategy } from "./strategies/dsh.strategy.js";
import { geminiStrategy } from "./strategies/gemini.strategy.js";
import { githubStrategy } from "./strategies/github.strategy.js";
import { junieStrategy } from "./strategies/junie.strategy.js";
import { opencodeStrategy } from "./strategies/opencode.strategy.js";

export function createPlatformStrategyRegistry(
  strategies?: readonly PlatformStrategy[],
): PlatformInstallStrategyRegistry {
  if (strategies !== undefined) {
    return new Map<AgentPlatform, PlatformStrategy>(
      strategies.map((strategy) => [strategy.id, strategy]),
    );
  }

  return new Map<AgentPlatform, PlatformStrategy>([
    ["agents", agentsStrategy],
    ["claude", claudeStrategy],
    ["codex", codexStrategy],
    ["gemini", geminiStrategy],
    ["opencode", opencodeStrategy],
    ["dsh", dshStrategy],
    ["junie", junieStrategy],
    ["cursor", cursorStrategy],
    ["github", githubStrategy],
  ]);
}

export const PLATFORM_STRATEGIES: PlatformInstallStrategyRegistry =
  createPlatformStrategyRegistry();

export function getPlatformStrategy(platform: AgentPlatform): PlatformStrategy {
  const strategy = PLATFORM_STRATEGIES.get(platform);
  if (strategy === undefined) {
    throw new CliUsageError(
      `Unknown platform "${String(platform)}". Valid platforms: ${Array.from(PLATFORM_STRATEGIES.keys()).join(", ")}.`,
    );
  }
  return strategy;
}
