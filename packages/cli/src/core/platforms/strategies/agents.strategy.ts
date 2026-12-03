import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  buildStandardPlatformEntries,
  dispatchPlatformPrepare,
  mergePlatformMarkdownOrAgent,
} from "../shared.js";

const mergeContent: PlatformStrategy["mergeContent"] = (context) =>
  mergePlatformMarkdownOrAgent("agents", context);

export const agentsStrategy: PlatformStrategy = {
  id: "agents",
  metadata: {
    id: "agents",
    label: "Antigravity & Universal .agents",
    toolsSummary: "Antigravity and universal .agents standard (.agents/)",
    projectDir: ".agents",
  },
  getTemplateEntries: () =>
    buildStandardPlatformEntries("agents", [
      {
        templateRel: "agents/rules/sdd-leader.md",
        projectRel: ".agents/rules/sdd-leader.md",
      },
    ]),
  mergeContent,
  prepareContent: (context) => dispatchPlatformPrepare(context, mergeContent),
  inspectAuxiliaryFiles: () => [],
};
