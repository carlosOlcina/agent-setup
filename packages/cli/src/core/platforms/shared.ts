import { SDD_AGENTS } from "../../const/sdd-agents.const.js";
import type {
  AgentPlatform,
  PlatformContentContext,
  PlatformTemplateEntry,
} from "../../interfaces/index.js";
import {
  extractManagedBlocks,
  preserveManagedBlocks,
} from "../managed-blocks.js";

export { SDD_AGENTS };

export function isPlainJsonObject(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePlainJsonObject(
  raw: string,
): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPlainJsonObject(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function deepMergeJsonObjects(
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

export function pickNonEmptyString(value: unknown, fallback: unknown): unknown {
  return typeof value === "string" && value.trim().length > 0
    ? value
    : fallback;
}

export function buildStandardPlatformEntries(
  platform: AgentPlatform,
  leadingEntries: readonly PlatformTemplateEntry[],
  agentExtension = ".md",
): readonly PlatformTemplateEntry[] {
  return [
    ...leadingEntries,
    ...SDD_AGENTS.map((agent) => ({
      templateRel: `${platform}/agents/${agent}${agentExtension}`,
      projectRel: `.${platform}/agents/${agent}${agentExtension}`,
    })),
  ];
}

export function prepareMarkdownContent(context: PlatformContentContext): {
  readonly content: string;
  readonly preservesManagedBlocks: boolean;
} {
  const isMarkdown =
    context.entry.projectRel.endsWith(".md") ||
    context.entry.projectRel.endsWith(".mdc");
  if (
    !isMarkdown ||
    context.action !== "overwrite" ||
    context.existingContent === undefined ||
    extractManagedBlocks(context.existingContent).length === 0
  ) {
    return {
      content: context.templateContent,
      preservesManagedBlocks: false,
    };
  }

  return {
    content: preserveManagedBlocks(
      context.existingContent,
      context.templateContent,
    ),
    preservesManagedBlocks: true,
  };
}

export function mergeJsonSettingsOverwrite(
  context: PlatformContentContext,
  normalizeMerged?: (
    merged: Record<string, unknown>,
    defaults: Readonly<Record<string, unknown>>,
  ) => Record<string, unknown>,
): {
  readonly content: string;
  readonly preservesManagedBlocks: boolean;
} {
  if (context.action !== "overwrite" || context.existingContent === undefined) {
    return {
      content: context.templateContent,
      preservesManagedBlocks: false,
    };
  }

  const templateObj = parsePlainJsonObject(context.templateContent);
  const existingObj = parsePlainJsonObject(context.existingContent);
  if (templateObj === undefined || existingObj === undefined) {
    return {
      content: context.templateContent,
      preservesManagedBlocks: false,
    };
  }

  const merged = deepMergeJsonObjects(templateObj, existingObj);
  const normalized =
    normalizeMerged !== undefined
      ? normalizeMerged(merged, templateObj)
      : merged;

  return {
    content: `${JSON.stringify(normalized, null, 2)}\n`,
    preservesManagedBlocks: false,
  };
}
