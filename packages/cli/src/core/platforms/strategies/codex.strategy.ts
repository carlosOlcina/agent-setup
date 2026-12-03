import type { PlatformStrategy } from "../../../interfaces/index.js";
import { buildStandardPlatformEntries } from "../shared.js";

export const codexStrategy: PlatformStrategy = {
  id: "codex",
  metadata: {
    id: "codex",
    label: "OpenAI Codex",
    toolsSummary: "OpenAI Codex (.codex/)",
    projectDir: ".codex",
  },
  getTemplateEntries: () =>
    buildStandardPlatformEntries(
      "codex",
      [{ templateRel: "codex/config.toml", projectRel: ".codex/config.toml" }],
      ".toml",
    ),
  prepareContent: (context) => ({
    content: context.templateContent,
    preservesManagedBlocks: false,
  }),
};
