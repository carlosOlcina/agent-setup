import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  buildStandardPlatformEntries,
  isPlainJsonObject,
  mergeJsonSettingsOverwrite,
  mergeUniqueStrings,
  pickNonEmptyString,
  prepareMarkdownContent,
} from "../shared.js";

const REQUIRED_CLAUDE_DENY_RULES = [
  "Bash(git push --force*)",
  "Bash(git push -f*)",
] as const;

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
  prepareContent: (context) =>
    context.entry.projectRel === ".claude/settings.json"
      ? mergeJsonSettingsOverwrite(context, normalizeClaudeSettings)
      : prepareMarkdownContent(context),
};
