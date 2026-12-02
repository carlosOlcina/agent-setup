import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  buildStandardPlatformEntries,
  mergeJsonSettingsOverwrite,
  prepareMarkdownContent,
} from "../shared.js";

export const junieStrategy: PlatformStrategy = {
  id: "junie",
  metadata: {
    id: "junie",
    label: "JetBrains Junie",
    toolsSummary: "JetBrains Junie (.junie/)",
    projectDir: ".junie",
  },
  getTemplateEntries: () =>
    buildStandardPlatformEntries("junie", [
      { templateRel: "junie/config.json", projectRel: ".junie/config.json" },
      {
        templateRel: "junie/rules/sdd-leader.md",
        projectRel: ".junie/rules/sdd-leader.md",
      },
    ]),
  prepareContent: (context) =>
    context.entry.projectRel === ".junie/config.json"
      ? mergeJsonSettingsOverwrite(context)
      : prepareMarkdownContent(context),
};
