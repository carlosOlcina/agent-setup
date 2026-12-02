import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  buildStandardPlatformEntries,
  prepareMarkdownContent,
} from "../shared.js";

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
  prepareContent: prepareMarkdownContent,
};
