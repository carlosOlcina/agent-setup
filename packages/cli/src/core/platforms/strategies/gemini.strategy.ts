import type {
  ConfigConflictItem,
  PlatformStrategy,
} from "../../../interfaces/index.js";
import { isStringArray, mergeJsonConfig } from "../../merge/index.js";
import {
  buildStandardPlatformEntries,
  dispatchPlatformPrepare,
  isPlainJsonObject,
  mergeJsonSettingsOverwrite,
  mergePlatformMarkdownOrAgent,
  mergeUniqueStrings,
  prepareMarkdownContent,
} from "../shared.js";

const REQUIRED_GEMINI_CONTEXT_FILES = ["GEMINI.md", "AGENTS.md"] as const;

function validateGeminiSettingsConflicts(
  existing: Readonly<Record<string, unknown>>,
): readonly ConfigConflictItem[] {
  const conflicts: ConfigConflictItem[] = [];
  if (Object.hasOwn(existing, "context")) {
    if (!isPlainJsonObject(existing.context)) {
      conflicts.push({
        kind: "setting_conflict",
        filePath: ".gemini/settings.json",
        platform: "gemini",
        keyOrSymbol: "context",
        message:
          'Existing "context" in ".gemini/settings.json" must be a JSON object.',
      });
    } else if (
      Object.hasOwn(existing.context, "fileName") &&
      !isStringArray(existing.context.fileName)
    ) {
      conflicts.push({
        kind: "setting_conflict",
        filePath: ".gemini/settings.json",
        platform: "gemini",
        keyOrSymbol: "context.fileName",
        message:
          'Existing "context.fileName" in ".gemini/settings.json" must be an array of strings.',
      });
    }
  }
  return conflicts;
}

function normalizeGeminiSettings(
  merged: Record<string, unknown>,
  defaults: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const context = isPlainJsonObject(merged.context)
    ? { ...merged.context }
    : {};
  const defaultFiles =
    isPlainJsonObject(defaults.context) &&
    Array.isArray(defaults.context.fileName)
      ? defaults.context.fileName
      : REQUIRED_GEMINI_CONTEXT_FILES;

  context.fileName = mergeUniqueStrings(defaultFiles, context.fileName);

  return {
    ...merged,
    context,
  };
}

const mergeContent: PlatformStrategy["mergeContent"] = (context) => {
  if (context.entry.projectRel === ".gemini/settings.json") {
    return mergeJsonConfig({
      filePath: ".gemini/settings.json",
      platform: "gemini",
      templateContent: context.templateContent,
      existingContent: context.existingContent,
      validateConflicts: validateGeminiSettingsConflicts,
      normalizeMerged: normalizeGeminiSettings,
    });
  }
  return mergePlatformMarkdownOrAgent("gemini", context);
};

export const geminiStrategy: PlatformStrategy = {
  id: "gemini",
  metadata: {
    id: "gemini",
    label: "Gemini CLI",
    toolsSummary: "Gemini CLI (.gemini/ + GEMINI.md)",
    projectDir: ".gemini",
    entryFile: "GEMINI.md",
  },
  getTemplateEntries: () =>
    buildStandardPlatformEntries("gemini", [
      { templateRel: "GEMINI.md", projectRel: "GEMINI.md" },
      {
        templateRel: "gemini/settings.json",
        projectRel: ".gemini/settings.json",
      },
    ]),
  mergeContent,
  prepareContent: (context) =>
    dispatchPlatformPrepare(context, mergeContent, (ctx) =>
      ctx.entry.projectRel === ".gemini/settings.json"
        ? mergeJsonSettingsOverwrite(ctx, normalizeGeminiSettings)
        : prepareMarkdownContent(ctx),
    ),
  inspectAuxiliaryFiles: () => [],
};
