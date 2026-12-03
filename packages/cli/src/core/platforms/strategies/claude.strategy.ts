import path from "node:path";
import { ConfigConflictError } from "../../../errors/index.js";
import type {
  ConfigConflictItem,
  PlatformStrategy,
} from "../../../interfaces/index.js";
import { readTextIfFile } from "../../fs.util.js";
import {
  isStringArray,
  mergeJsonConfig,
  parseJsonForMerge,
} from "../../merge/index.js";
import {
  buildStandardPlatformEntries,
  dispatchPlatformPrepare,
  isPlainJsonObject,
  mergeJsonSettingsOverwrite,
  mergePlatformMarkdownOrAgent,
  mergeUniqueStrings,
  pickNonEmptyString,
  prepareMarkdownContent,
} from "../shared.js";

const REQUIRED_CLAUDE_DENY_RULES = [
  "Bash(git push --force*)",
  "Bash(git push -f*)",
] as const;

const FORCE_PUSH_ALLOW_PATTERN = /^Bash\(\s*git\s+push\s+(?:--force|-f)\b/;

function validateClaudeJsonConflicts(
  filePath: string,
  existing: Readonly<Record<string, unknown>>,
): readonly ConfigConflictItem[] {
  const conflicts: ConfigConflictItem[] = [];
  if (Object.hasOwn(existing, "agent") && existing.agent !== "leader") {
    conflicts.push({
      kind: "setting_conflict",
      filePath,
      platform: "claude",
      keyOrSymbol: "agent",
      message: `Existing "agent" (${String(existing.agent)}) conflicts with required "leader".`,
    });
  }
  if (
    Object.hasOwn(existing, "$schema") &&
    typeof existing.$schema !== "string"
  ) {
    conflicts.push({
      kind: "setting_conflict",
      filePath,
      platform: "claude",
      keyOrSymbol: "$schema",
      message: 'Existing "$schema" must be a string.',
    });
  }
  if (Object.hasOwn(existing, "permissions")) {
    if (!isPlainJsonObject(existing.permissions)) {
      conflicts.push({
        kind: "setting_conflict",
        filePath,
        platform: "claude",
        keyOrSymbol: "permissions",
        message: 'Existing "permissions" must be a JSON object.',
      });
    } else {
      if (
        Object.hasOwn(existing.permissions, "deny") &&
        !isStringArray(existing.permissions.deny)
      ) {
        conflicts.push({
          kind: "setting_conflict",
          filePath,
          platform: "claude",
          keyOrSymbol: "permissions.deny",
          message: 'Existing "permissions.deny" must be an array of strings.',
        });
      }
      if (Object.hasOwn(existing.permissions, "allow")) {
        if (!isStringArray(existing.permissions.allow)) {
          conflicts.push({
            kind: "setting_conflict",
            filePath,
            platform: "claude",
            keyOrSymbol: "permissions.allow",
            message:
              'Existing "permissions.allow" must be an array of strings.',
          });
        } else if (
          existing.permissions.allow.some(
            (rule) =>
              (REQUIRED_CLAUDE_DENY_RULES as readonly string[]).includes(
                rule,
              ) || FORCE_PUSH_ALLOW_PATTERN.test(rule.trim()),
          )
        ) {
          conflicts.push({
            kind: "setting_conflict",
            filePath,
            platform: "claude",
            keyOrSymbol: "permissions.allow",
            message:
              'Existing "permissions.allow" explicitly permits force-push rules denied by SDD settings.',
          });
        }
      }
    }
  }
  return conflicts;
}

function normalizeClaudeSettings(
  merged: Record<string, unknown>,
  defaults: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const permissions = isPlainJsonObject(merged.permissions)
    ? { ...merged.permissions }
    : {};
  const defaultDeny =
    isPlainJsonObject(defaults.permissions) &&
    Array.isArray(defaults.permissions.deny)
      ? defaults.permissions.deny
      : REQUIRED_CLAUDE_DENY_RULES;

  permissions.deny = mergeUniqueStrings(defaultDeny, permissions.deny);

  return {
    ...merged,
    $schema: pickNonEmptyString(merged.$schema, defaults.$schema),
    agent: "leader",
    permissions,
  };
}

const mergeContent: PlatformStrategy["mergeContent"] = (context) => {
  if (context.entry.projectRel === ".claude/settings.json") {
    return mergeJsonConfig({
      filePath: ".claude/settings.json",
      platform: "claude",
      templateContent: context.templateContent,
      existingContent: context.existingContent,
      validateConflicts: (existing) =>
        validateClaudeJsonConflicts(".claude/settings.json", existing),
      normalizeMerged: normalizeClaudeSettings,
    });
  }
  return mergePlatformMarkdownOrAgent("claude", context);
};

export const claudeStrategy: PlatformStrategy = {
  id: "claude",
  metadata: {
    id: "claude",
    label: "Claude Code",
    toolsSummary: "Claude Code (.claude/ + CLAUDE.md)",
    projectDir: ".claude",
    entryFile: "CLAUDE.md",
  },
  getTemplateEntries: () =>
    buildStandardPlatformEntries("claude", [
      { templateRel: "CLAUDE.md", projectRel: "CLAUDE.md" },
      {
        templateRel: "claude/settings.json",
        projectRel: ".claude/settings.json",
      },
    ]),
  mergeContent,
  prepareContent: (context) =>
    dispatchPlatformPrepare(context, mergeContent, (ctx) =>
      ctx.entry.projectRel === ".claude/settings.json"
        ? mergeJsonSettingsOverwrite(ctx, normalizeClaudeSettings)
        : prepareMarkdownContent(ctx),
    ),
  inspectAuxiliaryFiles: (context) => {
    if (context.conflictPolicy !== "merge") {
      return [];
    }
    const existing = readTextIfFile(path.join(context.rootDir, ".claude.json"));
    if (existing === undefined) {
      return [];
    }
    const parsed = parseJsonForMerge(".claude.json", existing, "claude");
    const conflicts = validateClaudeJsonConflicts(".claude.json", parsed);
    if (conflicts.length > 0) {
      throw new ConfigConflictError(conflicts);
    }
    return [
      {
        relativePath: ".claude.json",
        action: "skip",
        preservesManagedBlocks: false,
        content: existing,
      },
    ];
  },
};
