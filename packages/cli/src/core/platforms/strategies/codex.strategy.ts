import type { PlatformStrategy } from "../../../interfaces/index.js";
import { mergeCodexConfigToml } from "../../merge/index.js";
import {
  buildStandardPlatformEntries,
  dispatchPlatformPrepare,
  mergePlatformMarkdownOrAgent,
} from "../shared.js";

const mergeContent: PlatformStrategy["mergeContent"] = (context) =>
  context.entry.projectRel === ".codex/config.toml"
    ? mergeCodexConfigToml(
        ".codex/config.toml",
        context.templateContent,
        context.existingContent,
      )
    : mergePlatformMarkdownOrAgent("codex", context);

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
  mergeContent,
  prepareContent: (context) =>
    dispatchPlatformPrepare(context, mergeContent, (ctx) => ({
      content: ctx.templateContent,
      preservesManagedBlocks: false,
    })),
  inspectAuxiliaryFiles: () => [],
};
