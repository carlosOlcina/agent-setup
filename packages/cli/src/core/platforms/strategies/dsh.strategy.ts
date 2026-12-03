import type { PlatformStrategy } from "../../../interfaces/index.js";
import {
  isPlainJsonObject,
  mergeJsonSettingsOverwrite,
  pickNonEmptyString,
} from "../shared.js";

function normalizeDshPackageJson(
  merged: Record<string, unknown>,
  defaults: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const dsh = isPlainJsonObject(merged.dsh) ? { ...merged.dsh } : {};
  const bundle = isPlainJsonObject(dsh.bundle) ? { ...dsh.bundle } : {};
  bundle.patch = "./cordis.patch.yml";
  dsh.bundle = bundle;

  return {
    ...merged,
    name: pickNonEmptyString(merged.name, defaults.name),
    dsh,
  };
}

export const dshStrategy: PlatformStrategy = {
  id: "dsh",
  metadata: {
    id: "dsh",
    label: "DeepSeek Harness",
    toolsSummary: "DeepSeek Harness Cordis (.dsh/)",
    projectDir: ".dsh",
  },
  getTemplateEntries: () => [
    { templateRel: "dsh/package.json", projectRel: ".dsh/package.json" },
    {
      templateRel: "dsh/cordis.patch.yml",
      projectRel: ".dsh/cordis.patch.yml",
    },
  ],
  prepareContent: (context) =>
    context.entry.projectRel === ".dsh/package.json"
      ? mergeJsonSettingsOverwrite(context, normalizeDshPackageJson)
      : {
          content: context.templateContent,
          preservesManagedBlocks: false,
        },
};
