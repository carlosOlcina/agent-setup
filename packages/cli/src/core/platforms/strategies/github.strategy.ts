import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  buildStandardPlatformEntries,
  prepareMarkdownContent,
} from "../shared.js";

export const githubStrategy: PlatformStrategy = {
  id: "github",
  metadata: {
    id: "github",
    label: "GitHub Copilot",
    toolsSummary: "GitHub Copilot (.github/copilot-instructions.md + agents/)",
    projectDir: ".github",
  },
  getTemplateEntries: () =>
    buildStandardPlatformEntries(
      "github",
      [
        {
          templateRel: "github/copilot-instructions.md",
          projectRel: ".github/copilot-instructions.md",
        },
      ],
      ".agent.md",
    ),
  prepareContent: prepareMarkdownContent,
};
