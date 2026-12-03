import { ConfigConflictError } from "../../errors/index.js";
import type {
  ConfigConflictItem,
  ConfigConflictKind,
  PlatformPreparedContent,
} from "../../interfaces/index.js";
import { parseTomlDocument } from "../../validator/parsers.js";

function isTomlRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function tomlConflict(
  kind: ConfigConflictKind,
  filePath: string,
  keyOrSymbol: string,
  message: string,
  line?: number,
): ConfigConflictItem {
  return {
    kind,
    filePath,
    platform: "codex",
    keyOrSymbol,
    ...(line !== undefined ? { line } : {}),
    message,
  };
}

function formatTomlString(value: string): string {
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\x08/g, "\\b")
    .replace(/\f/g, "\\f")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t");
  return `"${escaped}"`;
}

function formatTomlValue(value: unknown): string {
  if (typeof value === "string") return formatTomlString(value);
  if (typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => formatTomlValue(item)).join(", ")}]`;
  }
  return '""';
}

function appendTomlSection(
  table: Readonly<Record<string, unknown>>,
  pathSegments: readonly string[],
  sections: string[],
): void {
  const scalarLines: string[] = [];
  const childTables: [string, Record<string, unknown>][] = [];

  for (const [key, value] of Object.entries(table)) {
    if (["__proto__", "constructor", "prototype"].includes(key)) continue;
    if (isTomlRecord(value)) {
      childTables.push([key, value]);
    } else if (value !== undefined) {
      scalarLines.push(`${key} = ${formatTomlValue(value)}`);
    }
  }

  if (pathSegments.length === 0) {
    if (scalarLines.length > 0) sections.push(scalarLines.join("\n"));
  } else if (scalarLines.length > 0 || childTables.length === 0) {
    sections.push([`[${pathSegments.join(".")}]`, ...scalarLines].join("\n"));
  }

  for (const [key, child] of childTables) {
    appendTomlSection(child, [...pathSegments, key], sections);
  }
}

function deepMergeTomlTables(
  defaults: Readonly<Record<string, unknown>>,
  existing: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(defaults)) {
    if (!["__proto__", "constructor", "prototype"].includes(key)) {
      merged[key] = value;
    }
  }
  for (const [key, existingValue] of Object.entries(existing)) {
    if (["__proto__", "constructor", "prototype"].includes(key)) continue;
    const defaultValue = merged[key];
    merged[key] =
      isTomlRecord(defaultValue) && isTomlRecord(existingValue)
        ? deepMergeTomlTables(defaultValue, existingValue)
        : existingValue;
  }
  return merged;
}

function validateCodexTomlConflicts(
  filePath: string,
  existing: Readonly<Record<string, unknown>>,
): readonly ConfigConflictItem[] {
  const conflicts: ConfigConflictItem[] = [];
  if (Object.hasOwn(existing, "features")) {
    if (!isTomlRecord(existing.features)) {
      conflicts.push(
        tomlConflict(
          "setting_conflict",
          filePath,
          "features",
          'Codex config key "features" must be a TOML table.',
        ),
      );
    } else if (
      Object.hasOwn(existing.features, "multi_agent") &&
      existing.features.multi_agent !== true
    ) {
      conflicts.push(
        tomlConflict(
          "setting_conflict",
          filePath,
          "features.multi_agent",
          'Existing "features.multi_agent" conflicts with required SDD setting (true).',
        ),
      );
    }
  }

  if (Object.hasOwn(existing, "agents")) {
    if (!isTomlRecord(existing.agents)) {
      conflicts.push(
        tomlConflict(
          "setting_conflict",
          filePath,
          "agents",
          'Codex config key "agents" must be a TOML table.',
        ),
      );
    } else {
      if (
        Object.hasOwn(existing.agents, "enabled") &&
        existing.agents.enabled !== true
      ) {
        conflicts.push(
          tomlConflict(
            "setting_conflict",
            filePath,
            "agents.enabled",
            'Existing "agents.enabled" conflicts with required SDD setting (true).',
          ),
        );
      }
      if (
        Object.hasOwn(existing.agents, "max_concurrent_threads_per_session")
      ) {
        const maxThreads = existing.agents.max_concurrent_threads_per_session;
        if (
          typeof maxThreads !== "number" ||
          !Number.isInteger(maxThreads) ||
          maxThreads < 1
        ) {
          conflicts.push(
            tomlConflict(
              "setting_conflict",
              filePath,
              "agents.max_concurrent_threads_per_session",
              'Existing "agents.max_concurrent_threads_per_session" must be an integer >= 1.',
            ),
          );
        }
      }
    }
  }
  return conflicts;
}

export function mergeCodexConfigToml(
  filePath: string,
  templateContent: string,
  existingContent: string,
): PlatformPreparedContent {
  const parsedTpl = parseTomlDocument(templateContent);
  if (!parsedTpl.ok) {
    throw new ConfigConflictError([
      tomlConflict(
        "malformed_config",
        filePath,
        "config",
        `Malformed template TOML in "${filePath}": ${parsedTpl.error.message}`,
        parsedTpl.error.line,
      ),
    ]);
  }
  const parsedExisting = parseTomlDocument(existingContent);
  if (!parsedExisting.ok) {
    throw new ConfigConflictError([
      tomlConflict(
        "malformed_config",
        filePath,
        "config",
        `Malformed TOML in "${filePath}": ${parsedExisting.error.message}`,
        parsedExisting.error.line,
      ),
    ]);
  }
  const conflicts = validateCodexTomlConflicts(filePath, parsedExisting.data);
  if (conflicts.length > 0) throw new ConfigConflictError(conflicts);

  const merged = deepMergeTomlTables(parsedTpl.data, parsedExisting.data);
  const sections: string[] = [];
  appendTomlSection(merged, [], sections);
  const serialized = `${sections.join("\n\n")}\n`;

  const roundTrip = parseTomlDocument(serialized);
  if (!roundTrip.ok) {
    throw new ConfigConflictError([
      tomlConflict(
        "malformed_config",
        filePath,
        "config",
        `Unable to serialize merged TOML for "${filePath}": ${roundTrip.error.message}`,
        roundTrip.error.line,
      ),
    ]);
  }
  return { content: serialized, preservesManagedBlocks: false };
}
