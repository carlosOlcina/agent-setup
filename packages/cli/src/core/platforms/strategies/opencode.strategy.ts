import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  buildStandardPlatformEntries,
  mergeJsonSettingsOverwrite,
  pickNonEmptyString,
  prepareMarkdownContent,
} from "../shared.js";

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
  prepareContent: (context) =>
    context.entry.projectRel === ".opencode/opencode.json"
      ? mergeJsonSettingsOverwrite(context, normalizeOpenCodeConfig)
      : prepareMarkdownContent(context),
};
