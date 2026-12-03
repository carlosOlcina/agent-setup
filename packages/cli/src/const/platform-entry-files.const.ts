import { PLATFORM_STRATEGIES } from "../core/platforms/registry.js";
import type {
  AgentPlatform,
  PlatformInstallStrategyRegistry,
} from "../interfaces/index.js";

function buildPlatformEntryFiles(
  strategies: PlatformInstallStrategyRegistry,
): Readonly<Partial<Record<AgentPlatform, string>>> {
  const entryFiles: Partial<Record<AgentPlatform, string>> = {};
  for (const [platform, strategy] of strategies) {
    if (strategy.metadata.entryFile !== undefined) {
      entryFiles[platform] = strategy.metadata.entryFile;
    }
  }
  return entryFiles;
}

export const PLATFORM_ENTRY_FILES: Readonly<
  Partial<Record<AgentPlatform, string>>
> = buildPlatformEntryFiles(PLATFORM_STRATEGIES);
