import { SDD_AGENTS } from "../../const/sdd-agents.const.js";
import type {
  AgentPlatform,
  PlatformContentContext,
  PlatformPreparedContent,
  PlatformTemplateEntry,
  SddAgentName,
} from "../../interfaces/index.js";
import {
  extractManagedBlocks,
  preserveManagedBlocks,
} from "../managed-blocks.js";
import {
  deepMergeJsonObjects,
  isPlainJsonObject,
  mergeCollidingSddAgent,
  mergeMarkdownEntryOrRule,
  mergeUniqueStrings,
  pickNonEmptyString,
} from "../merge/index.js";

export {
  isPlainJsonObject,
  mergeUniqueStrings,
  pickNonEmptyString,
  SDD_AGENTS,
};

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

export function prepareMarkdownContent(
  context: PlatformContentContext,
): PlatformPreparedContent {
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
): PlatformPreparedContent {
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

export function extractSddAgentName(
  platform: AgentPlatform,
  projectRel: string,
): SddAgentName | undefined {
  const prefix = `.${platform}/agents/`;
  if (!projectRel.startsWith(prefix)) {
    return undefined;
  }
  const fileName = projectRel.slice(prefix.length);
  const stem = fileName.replace(/(?:\.agent)?\.(?:md|toml)$/, "");
  return (SDD_AGENTS as readonly string[]).includes(stem)
    ? (stem as SddAgentName)
    : undefined;
}

export function mergePlatformMarkdownOrAgent(
  platform: AgentPlatform,
  context: PlatformContentContext & { readonly existingContent: string },
): PlatformPreparedContent {
  const agent = extractSddAgentName(platform, context.entry.projectRel);
  if (agent !== undefined) {
    return mergeCollidingSddAgent({
      platform,
      agent,
      filePath: context.entry.projectRel,
      templateContent: context.templateContent,
      existingContent: context.existingContent,
    });
  }

  return mergeMarkdownEntryOrRule({
    filePath: context.entry.projectRel,
    platform,
    templateContent: context.templateContent,
    existingContent: context.existingContent,
  });
}

export function dispatchPlatformPrepare(
  context: PlatformContentContext,
  mergeContent: (
    ctx: PlatformContentContext & { readonly existingContent: string },
  ) => PlatformPreparedContent,
  overwritePrepare: (
    ctx: PlatformContentContext,
  ) => PlatformPreparedContent = prepareMarkdownContent,
): PlatformPreparedContent {
  if (context.action === "merge" && context.existingContent !== undefined) {
    return mergeContent({
      ...context,
      existingContent: context.existingContent,
    });
  }
  return overwritePrepare(context);
}
