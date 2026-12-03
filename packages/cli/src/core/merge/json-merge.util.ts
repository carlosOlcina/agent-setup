import { ConfigConflictError } from "../../errors/index.js";
import type {
  AgentPlatform,
  ConfigConflictItem,
  PlatformPreparedContent,
} from "../../interfaces/index.js";
import { parseJsonDocument } from "../../validator/parsers.js";

export function isPlainJsonObject(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isStringArray(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

export function pickNonEmptyString(value: unknown, fallback: unknown): unknown {
  return typeof value === "string" && value.trim().length > 0
    ? value
    : fallback;
}

export function mergeUniqueStrings(
  primary: unknown,
  secondary: unknown,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  for (const list of [primary, secondary]) {
    if (!Array.isArray(list)) {
      continue;
    }
    for (const item of list) {
      if (typeof item === "string" && !seen.has(item)) {
        seen.add(item);
        result.push(item);
      }
    }
  }

  return result;
}

export function deepMergeJsonObjects(
  defaults: Readonly<Record<string, unknown>>,
  existing: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(defaults)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      continue;
    }
    merged[key] = value;
  }

  for (const [key, existingValue] of Object.entries(existing)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      continue;
    }
    const defaultValue = merged[key];
    merged[key] =
      isPlainJsonObject(defaultValue) && isPlainJsonObject(existingValue)
        ? deepMergeJsonObjects(defaultValue, existingValue)
        : existingValue;
  }

  return merged;
}

export function parseJsonForMerge(
  filePath: string,
  raw: string,
  platform?: AgentPlatform,
): Record<string, unknown> {
  const parsed = parseJsonDocument(raw);
  if (!parsed.ok) {
    throw new ConfigConflictError([
      {
        kind: "malformed_config",
        filePath,
        ...(platform !== undefined ? { platform } : {}),
        line: parsed.error.line,
        message: `Malformed JSON in "${filePath}": ${parsed.error.message}`,
      },
    ]);
  }
  return parsed.data;
}

export function mergeJsonConfig(options: {
  readonly filePath: string;
  readonly platform: AgentPlatform;
  readonly templateContent: string;
  readonly existingContent: string;
  readonly validateConflicts?: (
    existing: Readonly<Record<string, unknown>>,
    defaults: Readonly<Record<string, unknown>>,
  ) => readonly ConfigConflictItem[];
  readonly normalizeMerged?: (
    merged: Record<string, unknown>,
    defaults: Readonly<Record<string, unknown>>,
  ) => Record<string, unknown>;
}): PlatformPreparedContent {
  const templateObj = parseJsonForMerge(
    options.filePath,
    options.templateContent,
    options.platform,
  );
  const existingObj = parseJsonForMerge(
    options.filePath,
    options.existingContent,
    options.platform,
  );

  if (options.validateConflicts !== undefined) {
    const conflicts = options.validateConflicts(existingObj, templateObj);
    if (conflicts.length > 0) {
      throw new ConfigConflictError(conflicts);
    }
  }

  const merged = deepMergeJsonObjects(templateObj, existingObj);
  const normalized =
    options.normalizeMerged !== undefined
      ? options.normalizeMerged(merged, templateObj)
      : merged;

  return {
    content: `${JSON.stringify(normalized, null, 2)}\n`,
    preservesManagedBlocks: false,
  };
}
