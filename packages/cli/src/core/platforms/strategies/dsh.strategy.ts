import path from "node:path";
import type {
  ConfigConflictItem,
  PlatformStrategy,
} from "../../../interfaces/index.js";
import { mergeDshCordisPatchYaml, mergeJsonConfig } from "../../merge/index.js";
import {
  dispatchPlatformPrepare,
  isPlainJsonObject,
  mergeJsonSettingsOverwrite,
  pickNonEmptyString,
} from "../shared.js";

function validateDshPackageConflicts(
  existing: Readonly<Record<string, unknown>>,
): readonly ConfigConflictItem[] {
  const conflicts: ConfigConflictItem[] = [];
  if (
    Object.hasOwn(existing, "name") &&
    (typeof existing.name !== "string" || existing.name.trim().length === 0)
  ) {
    conflicts.push({
      kind: "setting_conflict",
      filePath: ".dsh/package.json",
      platform: "dsh",
      keyOrSymbol: "name",
      message:
        'Existing "name" in ".dsh/package.json" must be a non-empty string.',
    });
  }
  if (Object.hasOwn(existing, "dsh")) {
    if (!isPlainJsonObject(existing.dsh)) {
      conflicts.push({
        kind: "setting_conflict",
        filePath: ".dsh/package.json",
        platform: "dsh",
        keyOrSymbol: "dsh",
        message: 'Existing "dsh" in ".dsh/package.json" must be a JSON object.',
      });
    } else if (Object.hasOwn(existing.dsh, "bundle")) {
      if (!isPlainJsonObject(existing.dsh.bundle)) {
        conflicts.push({
          kind: "setting_conflict",
          filePath: ".dsh/package.json",
          platform: "dsh",
          keyOrSymbol: "dsh.bundle",
          message:
            'Existing "dsh.bundle" in ".dsh/package.json" must be a JSON object.',
        });
      } else if (Object.hasOwn(existing.dsh.bundle, "patch")) {
        const patchVal = existing.dsh.bundle.patch;
        const resolved =
          typeof patchVal === "string" && patchVal.trim().length > 0
            ? path.posix.resolve("/.dsh", patchVal.replace(/\\/g, "/"))
            : "";
        if (resolved !== "/.dsh/cordis.patch.yml") {
          conflicts.push({
            kind: "setting_conflict",
            filePath: ".dsh/package.json",
            platform: "dsh",
            keyOrSymbol: "dsh.bundle.patch",
            message: `Existing "dsh.bundle.patch" (${String(patchVal)}) resolves outside "./cordis.patch.yml".`,
          });
        }
      }
    }
  }
  return conflicts;
}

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

const mergeContent: PlatformStrategy["mergeContent"] = (context) => {
  if (context.entry.projectRel === ".dsh/package.json") {
    return mergeJsonConfig({
      filePath: ".dsh/package.json",
      platform: "dsh",
      templateContent: context.templateContent,
      existingContent: context.existingContent,
      validateConflicts: validateDshPackageConflicts,
      normalizeMerged: normalizeDshPackageJson,
    });
  }
  return mergeDshCordisPatchYaml(
    ".dsh/cordis.patch.yml",
    context.templateContent,
    context.existingContent,
  );
};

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
  mergeContent,
  prepareContent: (context) =>
    dispatchPlatformPrepare(context, mergeContent, (ctx) =>
      ctx.entry.projectRel === ".dsh/package.json"
        ? mergeJsonSettingsOverwrite(ctx, normalizeDshPackageJson)
        : {
            content: ctx.templateContent,
            preservesManagedBlocks: false,
          },
    ),
  inspectAuxiliaryFiles: () => [],
};
