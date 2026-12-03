import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  buildStandardPlatformEntries,
  isPlainJsonObject,
  mergeJsonSettingsOverwrite,
  mergeUniqueStrings,
  prepareMarkdownContent,
} from "../shared.js";

const REQUIRED_GEMINI_CONTEXT_FILES = ["GEMINI.md", "AGENTS.md"] as const;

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
  prepareContent: (context) =>
    context.entry.projectRel === ".gemini/settings.json"
      ? mergeJsonSettingsOverwrite(context, normalizeGeminiSettings)
      : prepareMarkdownContent(context),
};
