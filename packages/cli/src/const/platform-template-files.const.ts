import { PLATFORM_STRATEGIES } from "../core/platforms/registry.js";
import type {
  AgentPlatform,
  PlatformInstallStrategyRegistry,
  PlatformTemplateEntry,
} from "../interfaces/index.js";

function buildPlatformTemplateFiles(
  strategies: PlatformInstallStrategyRegistry,
): Readonly<Record<AgentPlatform, readonly PlatformTemplateEntry[]>> {
  const templateFiles = {} as Record<
    AgentPlatform,
    readonly PlatformTemplateEntry[]
  >;
  for (const [platform, strategy] of strategies) {
    templateFiles[platform] = strategy.getTemplateEntries();
  }
  return templateFiles;
}

export const PLATFORM_TEMPLATE_FILES: Readonly<
  Record<AgentPlatform, readonly PlatformTemplateEntry[]>
> = buildPlatformTemplateFiles(PLATFORM_STRATEGIES);
