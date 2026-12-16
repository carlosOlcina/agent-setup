import path from "node:path";
import { ConfigConflictError } from "../errors/index.js";
import type {
  ConfigConflictItem,
  HarnessInstallPlan,
  HarnessPlanCandidate,
  PlannedFileAction,
  PlannedFileOperation,
  PlanHarnessOptions,
  PlatformContentContext,
} from "../interfaces/index.js";
import { resolveBundledTemplatesDir } from "../validator/bridge.js";
import { detectProjectContext } from "./detect/index.js";
import { readTextIfFile } from "./fs.util.js";
import {
  legacyLanguageCandidates,
  rejectSkippedLanguageUpgrade,
  upgradeLanguageGuide,
} from "./language-upgrade.js";
import { planOutputLanguage } from "./output-language.js";
import { mergeMarkdownEntryOrRule } from "./merge/index.js";
import {
  buildDefaultAdapterValues,
  renderTemplateString,
} from "./placeholders/index.js";
import {
  buildPlanCandidates,
  normalizePlatformList,
  readTemplateFile,
  resolveContainedTargetPath,
  resolvePlannedAction,
} from "./plan-paths.util.js";
import {
  getPlatformStrategy,
  prepareMarkdownContent,
} from "./platforms/index.js";

export { normalizePlatformList, resolveContainedTargetPath };

function prepareCandidateOperation(
  candidate: HarnessPlanCandidate,
  action: PlannedFileAction,
  targetPath: string,
  templateRoot: string,
  adapterValues: ReturnType<typeof buildDefaultAdapterValues>,
): PlannedFileOperation {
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
      action === "overwrite" || action === "merge"
        ? readTextIfFile(targetPath)
        : undefined;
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
        : action === "merge" && existingContent !== undefined
          ? mergeMarkdownEntryOrRule({
              filePath: candidate.projectRel,
              templateContent: renderedTemplate,
              existingContent,
            })
          : prepareMarkdownContent(context);
    content = prepared.content;
    preservesManagedBlocks = prepared.preservesManagedBlocks;
  }
  return {
    relativePath: candidate.projectRel,
    action,
    preservesManagedBlocks,
    category: candidate.category,
    ...(candidate.platform !== undefined
      ? { platform: candidate.platform }
      : {}),
    content,
  };
}

export function planHarnessInstallation(
  options: PlanHarnessOptions,
): HarnessInstallPlan {
  return buildHarnessPlan(options, false);
}

export function inspectHarnessInstallation(
  options: PlanHarnessOptions,
): HarnessInstallPlan {
  return buildHarnessPlan(options, true);
}

function buildHarnessPlan(
  options: PlanHarnessOptions,
  inspectOnly: boolean,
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
  const conflictPolicy = options.conflictPolicy ?? "merge";
  if (
    conflictPolicy !== "merge" &&
    conflictPolicy !== "overwrite" &&
    conflictPolicy !== "skip"
  ) {
    throw new TypeError(
      'Plan option "conflictPolicy" must be "merge", "overwrite", or "skip".',
    );
  }

  const templateRoot =
    options.templateRoot !== undefined
      ? path.resolve(options.templateRoot)
      : resolveBundledTemplatesDir();
  const adapterValues = buildDefaultAdapterValues(
    detectProjectContext(resolvedRoot),
    options.adapterValues,
  );
  const operations: PlannedFileOperation[] = [];
  const seenPaths = new Set<string>();
  const conflicts: ConfigConflictItem[] = [];
  const counts = { create: 0, merge: 0, overwrite: 0, skip: 0 };
  const { language, operation: languageOperation } = planOutputLanguage(
    resolvedRoot,
    options,
  );
  const legacyCandidates =
    language === "es" && !inspectOnly
      ? legacyLanguageCandidates(resolvedRoot)
      : [];
  if (conflictPolicy === "skip") rejectSkippedLanguageUpgrade(legacyCandidates);
  const legacyPaths = new Set(
    legacyCandidates.map((candidate) => candidate.projectRel),
  );

  for (const candidate of [
    ...buildPlanCandidates(platforms),
    ...legacyCandidates,
  ]) {
    if (seenPaths.has(candidate.projectRel)) continue;
    seenPaths.add(candidate.projectRel);
    const targetPath = resolveContainedTargetPath(
      resolvedRoot,
      candidate.projectRel,
    );
    const action = resolvePlannedAction(
      targetPath,
      options.mode,
      conflictPolicy,
      candidate,
    );
    try {
      const prepared = prepareCandidateOperation(
        candidate,
        action,
        targetPath,
        templateRoot,
        adapterValues,
      );
      const op = legacyPaths.has(candidate.projectRel)
        ? upgradeLanguageGuide(candidate, prepared, targetPath, templateRoot)
        : prepared;
      counts[op.action] += 1;
      operations.push(op);
    } catch (error) {
      if (error instanceof ConfigConflictError) {
        conflicts.push(...error.conflicts);
      } else {
        throw error;
      }
    }
  }

  for (const platform of platforms) {
    try {
      for (const aux of getPlatformStrategy(platform).inspectAuxiliaryFiles({
        rootDir: resolvedRoot,
        conflictPolicy,
      })) {
        if (seenPaths.has(aux.relativePath)) continue;
        seenPaths.add(aux.relativePath);
        counts[aux.action] += 1;
        operations.push({
          relativePath: aux.relativePath,
          action: aux.action,
          preservesManagedBlocks: aux.preservesManagedBlocks,
          category: "platform",
          platform,
          content: aux.content,
        });
      }
    } catch (error) {
      if (error instanceof ConfigConflictError) {
        conflicts.push(...error.conflicts);
      } else {
        throw error;
      }
    }
  }

  if (conflicts.length > 0) throw new ConfigConflictError(conflicts);
  operations.push(languageOperation);
  counts[languageOperation.action] += 1;
  return {
    mode: options.mode,
    rootDir: resolvedRoot,
    platforms,
    operations,
    counts,
  };
}
