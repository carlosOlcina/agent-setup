import type { PlatformStrategy } from "../../../interfaces/index.js";
import { mergeJsonConfig } from "../../merge/index.js";
import {
  buildStandardPlatformEntries,
  dispatchPlatformPrepare,
  mergeJsonSettingsOverwrite,
  mergePlatformMarkdownOrAgent,
  prepareMarkdownContent,
} from "../shared.js";

const mergeContent: PlatformStrategy["mergeContent"] = (context) => {
  if (context.entry.projectRel === ".junie/config.json") {
    return mergeJsonConfig({
      filePath: ".junie/config.json",
      platform: "junie",
      templateContent: context.templateContent,
      existingContent: context.existingContent,
    });
  }
  return mergePlatformMarkdownOrAgent("junie", context);
};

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
  mergeContent,
  prepareContent: (context) =>
    dispatchPlatformPrepare(context, mergeContent, (ctx) =>
      ctx.entry.projectRel === ".junie/config.json"
        ? mergeJsonSettingsOverwrite(ctx)
        : prepareMarkdownContent(ctx),
    ),
  inspectAuxiliaryFiles: () => [],
};
