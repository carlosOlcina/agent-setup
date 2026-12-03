import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  buildStandardPlatformEntries,
  dispatchPlatformPrepare,
  mergePlatformMarkdownOrAgent,
} from "../shared.js";

const mergeContent: PlatformStrategy["mergeContent"] = (context) =>
  mergePlatformMarkdownOrAgent("cursor", context);

export const cursorStrategy: PlatformStrategy = {
  id: "cursor",
  metadata: {
    id: "cursor",
    label: "Cursor",
    toolsSummary: "Cursor (.cursor/)",
    projectDir: ".cursor",
  },
  getTemplateEntries: () =>
    buildStandardPlatformEntries("cursor", [
      {
        templateRel: "cursor/rules/sdd-leader.mdc",
        projectRel: ".cursor/rules/sdd-leader.mdc",
      },
    ]),
  mergeContent,
  prepareContent: (context) => dispatchPlatformPrepare(context, mergeContent),
  inspectAuxiliaryFiles: () => [],
};
