import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import {
  assertValidHarness as upstreamAssertValidHarness,
  detectProjectPlatforms as upstreamDetectProjectPlatforms,
  validateHarness as upstreamValidateHarness,
} from "@repo/agent-conf";
import { isExistingDirectory, isExistingFile } from "../core/fs.util.js";
import { TemplateResolutionError } from "../errors/index.js";
import type {
  AgentPlatform,
  ValidateProjectOptions,
  ValidationResult,
  ValidationSummary,
} from "../interfaces/index.js";

export function resolveBundledTemplatesDir(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(currentDir, "../templates"),
    path.resolve(currentDir, "../../templates"),
    fileURLToPath(new URL("../templates", import.meta.url)),
  ];

  for (const candidate of candidates) {
    if (
      isExistingDirectory(candidate) &&
      isExistingFile(path.join(candidate, "AGENTS.md")) &&
      isExistingDirectory(path.join(candidate, "agents"))
    ) {
      return candidate;
    }
  }

  throw new TemplateResolutionError(
    "Unable to locate bundled SDD templates inside package distribution (dist/templates).",
  );
}

export function detectInstalledPlatforms(
  rootDir: string,
): readonly AgentPlatform[] {
  return upstreamDetectProjectPlatforms(path.resolve(rootDir));
}

export function validateProjectHarness(
  options: ValidateProjectOptions,
): ValidationResult {
  if (typeof options !== "object" || options === null) {
    throw new TypeError("Validation options must be a non-null object.");
  }

  const resolvedRoot = path.resolve(options.rootDir);
  if (options.platforms !== undefined) {
    return upstreamValidateHarness({
      rootDir: resolvedRoot,
      mode: "project",
      platforms: options.platforms,
    });
  }

  return upstreamValidateHarness({
    rootDir: resolvedRoot,
    mode: "project",
  });
}

export function assertValidTemplateRoot(
  templateRoot: string,
): ValidationSummary {
  return upstreamAssertValidHarness({
    rootDir: path.resolve(templateRoot),
    mode: "template",
  });
}
