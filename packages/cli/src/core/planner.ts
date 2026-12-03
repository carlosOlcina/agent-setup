import path from "node:path";
import {
  ADAPTER_FILES,
  AGENT_PLATFORMS,
  CORE_INVARIANT_FILES,
} from "../const/index.js";
import { CliUsageError, TemplateResolutionError } from "../errors/index.js";
import type {
  AgentPlatform,
  HarnessInstallPlan,
  HarnessPlanCandidate,
  PlannedFileAction,
  PlannedFileOperation,
  PlanHarnessOptions,
  PlatformContentContext,
} from "../interfaces/index.js";
import { resolveBundledTemplatesDir } from "../validator/bridge.js";
import { detectProjectContext } from "./detect/index.js";
import { isExistingFile, readTextIfFile } from "./fs.util.js";
import {
  buildDefaultAdapterValues,
  renderTemplateString,
} from "./placeholders/index.js";
import {
  getPlatformStrategy,
  prepareMarkdownContent,
} from "./platforms/index.js";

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
  const relativeFromRoot = path.relative(resolvedRoot, targetPath);
  if (
    relativeFromRoot.length === 0 ||
    relativeFromRoot.startsWith("..") ||
    path.isAbsolute(relativeFromRoot)
  ) {
    throw new TemplateResolutionError(
      `Resolved target path "${relativePath}" escapes root directory "${resolvedRoot}".`,
    );
  }
  return targetPath;
}

function readTemplateFile(templateRoot: string, templateRel: string): string {
  const content = readTextIfFile(path.join(templateRoot, templateRel));
  if (content === undefined) {
    throw new TemplateResolutionError(
      `Missing canonical template file "${templateRel}" under "${templateRoot}".`,
    );
  }
  return content;
}

function buildPlanCandidates(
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

export function planHarnessInstallation(
  options: PlanHarnessOptions,
): HarnessInstallPlan {
  if (typeof options !== "object" || options === null) {
    throw new TypeError("Plan options must be a non-null object.");
  }
  if (options.mode !== "init" && options.mode !== "add") {
    throw new TypeError('Plan option "mode" must be either "init" or "add".');
  }
  if (
    typeof options.rootDir !== "string" ||
    options.rootDir.trim().length === 0
  ) {
    throw new TypeError('Plan option "rootDir" must be a non-empty string.');
  }

  const resolvedRoot = path.resolve(options.rootDir);
  const platforms = normalizePlatformList(options.platforms);
  const conflictPolicy = options.conflictPolicy ?? "skip";
  if (conflictPolicy !== "overwrite" && conflictPolicy !== "skip") {
    throw new TypeError(
      'Plan option "conflictPolicy" must be either "overwrite" or "skip".',
    );
  }

  const templateRoot =
    options.templateRoot !== undefined
      ? path.resolve(options.templateRoot)
      : resolveBundledTemplatesDir();
  const detection = detectProjectContext(resolvedRoot);
  const adapterValues = buildDefaultAdapterValues(
    detection,
    options.adapterValues,
  );
  const candidates = buildPlanCandidates(platforms);

  const operations: PlannedFileOperation[] = [];
  const seenProjectPaths = new Set<string>();
  const counts = { create: 0, overwrite: 0, skip: 0 };

  for (const candidate of candidates) {
    if (seenProjectPaths.has(candidate.projectRel)) {
      continue;
    }
    seenProjectPaths.add(candidate.projectRel);

    const targetPath = resolveContainedTargetPath(
      resolvedRoot,
      candidate.projectRel,
    );
    const action: PlannedFileAction = !isExistingFile(targetPath)
      ? "create"
      : conflictPolicy === "overwrite"
        ? "overwrite"
        : "skip";

    let content = "";
    let preservesManagedBlocks = false;

    if (action !== "skip") {
      const rawTemplate = readTemplateFile(templateRoot, candidate.templateRel);
      const renderedTemplate =
        candidate.category === "adapter"
          ? renderTemplateString(rawTemplate, adapterValues, {
              jsonEscape: candidate.projectRel.endsWith(".json"),
            })
          : rawTemplate;

      const existingContent =
        action === "overwrite" ? readTextIfFile(targetPath) : undefined;
      const context: PlatformContentContext = {
        entry: {
          templateRel: candidate.templateRel,
          projectRel: candidate.projectRel,
        },
        templateContent: renderedTemplate,
        action,
        ...(existingContent !== undefined ? { existingContent } : {}),
      };

      const prepared =
        candidate.category === "platform" && candidate.platform !== undefined
          ? getPlatformStrategy(candidate.platform).prepareContent(context)
          : prepareMarkdownContent(context);
      content = prepared.content;
      preservesManagedBlocks = prepared.preservesManagedBlocks;
    }

    counts[action] += 1;
    operations.push({
      relativePath: candidate.projectRel,
      action,
      preservesManagedBlocks,
      category: candidate.category,
      ...(candidate.platform !== undefined
        ? { platform: candidate.platform }
        : {}),
      content,
    });
  }

  return {
    mode: options.mode,
    rootDir: resolvedRoot,
    platforms,
    operations,
    counts,
  };
}
