import {
  DEFAULT_SDD_OUTPUT_LANGUAGE,
  isSddOutputLanguage,
  readSddLanguageConfig,
  SDD_LANGUAGE_CONFIG,
} from "@repo/agent-conf";
import { CliUsageError, ConfigConflictError } from "../errors/index.js";
import type {
  PlanHarnessOptions,
  PlannedFileOperation,
  SddOutputLanguage,
} from "../interfaces/index.js";
export function readSavedLanguage(rootDir: string):
  | {
      readonly data: Readonly<Record<string, unknown>>;
      readonly outputLanguage: SddOutputLanguage;
    }
  | undefined {
  const parsed = readSddLanguageConfig(rootDir);
  if (parsed === undefined || parsed.ok) return parsed;
  throw new ConfigConflictError([
    {
      kind: "malformed_config",
      filePath: SDD_LANGUAGE_CONFIG,
      message: parsed.error.message,
      ...("line" in parsed.error ? { line: parsed.error.line } : {}),
    },
  ]);
}

export function planOutputLanguage(
  rootDir: string,
  { mode, outputLanguage }: PlanHarnessOptions,
): { language: SddOutputLanguage; operation: PlannedFileOperation } {
  if (outputLanguage !== undefined && !isSddOutputLanguage(outputLanguage)) {
    throw new CliUsageError('Expected outputLanguage to be "en" or "es".');
  }
  const saved = readSavedLanguage(rootDir);
  if (
    mode === "add" &&
    saved &&
    outputLanguage &&
    outputLanguage !== saved.outputLanguage
  ) {
    throw new ConfigConflictError([
      {
        kind: "setting_conflict",
        filePath: SDD_LANGUAGE_CONFIG,
        keyOrSymbol: "outputLanguage",
        message: "Platform addition must retain the saved SDD output language.",
      },
    ]);
  }
  const language =
    outputLanguage ?? saved?.outputLanguage ?? DEFAULT_SDD_OUTPUT_LANGUAGE;
  return {
    language,
    operation: {
      relativePath: SDD_LANGUAGE_CONFIG,
      action:
        saved === undefined
          ? "create"
          : saved.outputLanguage === language
            ? "skip"
            : "merge",
      content:
        JSON.stringify({ ...saved?.data, outputLanguage: language }, null, 2) +
        "\n",
      category: "core",
      preservesManagedBlocks: false,
    },
  };
}
