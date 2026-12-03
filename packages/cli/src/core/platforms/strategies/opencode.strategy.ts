import type {
  ConfigConflictItem,
  PlatformStrategy,
} from "../../../interfaces/index.js";
import { mergeJsonConfig } from "../../merge/index.js";
import {
  buildStandardPlatformEntries,
  dispatchPlatformPrepare,
  mergeJsonSettingsOverwrite,
  mergePlatformMarkdownOrAgent,
  pickNonEmptyString,
  prepareMarkdownContent,
} from "../shared.js";

function validateOpenCodeConflicts(
  existing: Readonly<Record<string, unknown>>,
): readonly ConfigConflictItem[] {
  const conflicts: ConfigConflictItem[] = [];
  if (
    Object.hasOwn(existing, "default_agent") &&
    existing.default_agent !== "leader"
  ) {
    conflicts.push({
      kind: "setting_conflict",
      filePath: ".opencode/opencode.json",
      platform: "opencode",
      keyOrSymbol: "default_agent",
      message: `Existing "default_agent" (${String(existing.default_agent)}) conflicts with required "leader".`,
    });
  }
  if (
    Object.hasOwn(existing, "$schema") &&
    typeof existing.$schema !== "string"
  ) {
    conflicts.push({
      kind: "setting_conflict",
      filePath: ".opencode/opencode.json",
      platform: "opencode",
      keyOrSymbol: "$schema",
      message:
        'Existing "$schema" in ".opencode/opencode.json" must be a string.',
    });
  }
  return conflicts;
}

function normalizeOpenCodeConfig(
  merged: Record<string, unknown>,
  defaults: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return {
    ...merged,
    $schema: pickNonEmptyString(merged.$schema, defaults.$schema),
    default_agent: "leader",
  };
}

const mergeContent: PlatformStrategy["mergeContent"] = (context) => {
  if (context.entry.projectRel === ".opencode/opencode.json") {
    return mergeJsonConfig({
      filePath: ".opencode/opencode.json",
      platform: "opencode",
      templateContent: context.templateContent,
      existingContent: context.existingContent,
      validateConflicts: validateOpenCodeConflicts,
      normalizeMerged: normalizeOpenCodeConfig,
    });
  }
  return mergePlatformMarkdownOrAgent("opencode", context);
};

export const opencodeStrategy: PlatformStrategy = {
  id: "opencode",
  metadata: {
    id: "opencode",
    label: "OpenCode V2",
    toolsSummary: "OpenCode V2 (.opencode/)",
    projectDir: ".opencode",
  },
  getTemplateEntries: () =>
    buildStandardPlatformEntries("opencode", [
      {
        templateRel: "opencode/opencode.json",
        projectRel: ".opencode/opencode.json",
      },
    ]),
  mergeContent,
  prepareContent: (context) =>
    dispatchPlatformPrepare(context, mergeContent, (ctx) =>
      ctx.entry.projectRel === ".opencode/opencode.json"
        ? mergeJsonSettingsOverwrite(ctx, normalizeOpenCodeConfig)
        : prepareMarkdownContent(ctx),
    ),
  inspectAuxiliaryFiles: () => [],
};
