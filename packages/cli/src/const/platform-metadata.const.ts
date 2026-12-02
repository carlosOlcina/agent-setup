import { PLATFORM_STRATEGIES } from "../core/platforms/registry.js";
import type {
  AgentPlatform,
  PlatformInstallStrategyRegistry,
  PlatformMetadata,
} from "../interfaces/index.js";

function buildPlatformMetadata(
  strategies: PlatformInstallStrategyRegistry,
): Readonly<Record<AgentPlatform, PlatformMetadata>> {
  const metadata = {} as Record<AgentPlatform, PlatformMetadata>;
  for (const [platform, strategy] of strategies) {
    metadata[platform] = strategy.metadata;
  }
  return metadata;
}

export const PLATFORM_METADATA: Readonly<
  Record<AgentPlatform, PlatformMetadata>
> = buildPlatformMetadata(PLATFORM_STRATEGIES);
