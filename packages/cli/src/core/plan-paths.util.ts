import path from "node:path";
import {
  ADAPTER_FILES,
  AGENT_PLATFORMS,
  CORE_INVARIANT_FILES,
} from "../const/index.js";
import { CliUsageError, TemplateResolutionError } from "../errors/index.js";
import type {
  AgentPlatform,
  ConflictPolicy,
  HarnessPlanCandidate,
  PlannedFileAction,
} from "../interfaces/index.js";
import { isExistingFile, readTextIfFile } from "./fs.util.js";
import { getPlatformStrategy } from "./platforms/index.js";

const VALID_PLATFORM_SET = new Set<string>(AGENT_PLATFORMS);

export function normalizePlatformList(
  platforms: readonly AgentPlatform[],
): readonly AgentPlatform[] {
  if (!Array.isArray(platforms) || platforms.length === 0) {
    throw new CliUsageError(
      `At least one valid platform must be specified. Valid platforms: ${AGENT_PLATFORMS.join(", ")}.`,
    );
  }
  const selectedSet = new Set<AgentPlatform>();
  for (const platform of platforms) {
    if (typeof platform !== "string" || !VALID_PLATFORM_SET.has(platform)) {
      throw new CliUsageError(
        `Unknown platform "${String(platform)}". Valid platforms: ${AGENT_PLATFORMS.join(", ")}.`,
      );
    }
    selectedSet.add(platform as AgentPlatform);
  }
  return AGENT_PLATFORMS.filter((platform) => selectedSet.has(platform));
}

export function resolveContainedTargetPath(
  resolvedRoot: string,
  relativePath: string,
): string {
  if (
    relativePath.length === 0 ||
    relativePath.includes("\0") ||
    path.isAbsolute(relativePath)
  ) {
    throw new TemplateResolutionError(
      `Unsafe target relative path "${relativePath}".`,
    );
  }
  const targetPath = path.resolve(resolvedRoot, relativePath);
  const relFromRoot = path.relative(resolvedRoot, targetPath);
  if (
    relFromRoot.length === 0 ||
    relFromRoot.startsWith("..") ||
    path.isAbsolute(relFromRoot)
  ) {
    throw new TemplateResolutionError(
      `Resolved target path "${relativePath}" escapes root directory "${resolvedRoot}".`,
    );
  }
  return targetPath;
}

export function readTemplateFile(
  templateRoot: string,
  templateRel: string,
): string {
  const content = readTextIfFile(path.join(templateRoot, templateRel));
  if (content === undefined) {
    throw new TemplateResolutionError(
      `Missing canonical template file "${templateRel}" under "${templateRoot}".`,
    );
  }
  return content;
}

export function buildPlanCandidates(
  platforms: readonly AgentPlatform[],
): readonly HarnessPlanCandidate[] {
  return [
    ...CORE_INVARIANT_FILES.map((file) => ({
      templateRel: file,
      projectRel: file,
      category: "core" as const,
    })),
    ...ADAPTER_FILES.map((file) => ({
      templateRel: file,
      projectRel: file,
      category: "adapter" as const,
    })),
    ...platforms.flatMap((platform) =>
      getPlatformStrategy(platform)
        .getTemplateEntries()
        .map((entry) => ({
          templateRel: entry.templateRel,
          projectRel: entry.projectRel,
          category: "platform" as const,
          platform,
        })),
    ),
  ];
}

export function resolvePlannedAction(
  targetPath: string,
  mode: "init" | "add",
  conflictPolicy: Exclude<ConflictPolicy, "prompt">,
  candidate: HarnessPlanCandidate,
): PlannedFileAction {
  if (!isExistingFile(targetPath)) return "create";
  if (conflictPolicy === "skip") return "skip";
  if (conflictPolicy === "overwrite") return "overwrite";
  if (candidate.category === "platform") return "merge";
  return mode === "init" && candidate.projectRel === "AGENTS.md"
    ? "merge"
    : "skip";
}
