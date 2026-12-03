import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  buildStandardPlatformEntries,
  dispatchPlatformPrepare,
  mergePlatformMarkdownOrAgent,
} from "../shared.js";

const mergeContent: PlatformStrategy["mergeContent"] = (context) =>
  mergePlatformMarkdownOrAgent("github", context);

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
  mergeContent,
  prepareContent: (context) => dispatchPlatformPrepare(context, mergeContent),
  inspectAuxiliaryFiles: () => [],
};
