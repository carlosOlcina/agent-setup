import path from "node:path";
import { AGENT_PLATFORMS } from "./constants.js";
import { HarnessValidationError } from "./errors.js";
import {
  readSddLanguageConfig,
  SDD_LANGUAGE_CONFIG,
} from "./output-language.js";
import type {
  AgentPlatform,
  ValidateHarnessOptions,
  ValidationIssue,
  ValidationResult,
  ValidationSummary,
} from "./types.js";
import { validateAgents } from "./validators/agents.validator.js";
import { validateDocsAdapter } from "./validators/docs-adapter.validator.js";
import { resolveActivePlatforms } from "./validators/platform-registry.js";
import { validateSpecs } from "./validators/specs.validator.js";
import {
  validateStructure,
  type ValidationContext,
} from "./validators/structure.validator.js";

const VALID_PLATFORM_SET = new Set<string>(AGENT_PLATFORMS);

function assertValidOptions(options: ValidateHarnessOptions): void {
  if (typeof options !== "object" || options === null) {
    throw new TypeError("Validation options must be a non-null object.");
  }

  if (
    typeof options.rootDir !== "string" ||
    options.rootDir.trim().length === 0
  ) {
    throw new TypeError(
      'Validation option "rootDir" must be a non-empty string.',
    );
  }

  if (options.mode !== "template" && options.mode !== "project") {
    throw new TypeError(
      'Validation option "mode" must be either "template" or "project".',
    );
  }

  if (
    options.canonicalTemplateRoot !== undefined &&
    (typeof options.canonicalTemplateRoot !== "string" ||
      options.canonicalTemplateRoot.trim().length === 0)
  ) {
    throw new TypeError(
      'Validation option "canonicalTemplateRoot" must be a non-empty string when provided.',
    );
  }

  if (options.platforms !== undefined) {
    if (options.mode === "template") {
      throw new TypeError(
        'Validation option "platforms" is not permitted in "template" mode (all nine platforms are always validated).',
      );
    }

    if (!Array.isArray(options.platforms) || options.platforms.length === 0) {
      throw new TypeError(
        'Validation option "platforms" must be a non-empty array of valid platform names.',
      );
    }

    for (const platform of options.platforms) {
      if (typeof platform !== "string" || !VALID_PLATFORM_SET.has(platform)) {
        throw new TypeError(
          `Unknown platform "${String(platform)}" in validation option "platforms". Valid platforms: ${AGENT_PLATFORMS.join(", ")}.`,
        );
      }
    }
  }
}

export function validateHarness(
  options: ValidateHarnessOptions,
): ValidationResult {
  assertValidOptions(options);

  const resolvedRoot = path.resolve(options.rootDir);
  const issues: ValidationIssue[] = [];
  const checkedFiles = new Set<string>();
  const requestedPlatforms: readonly AgentPlatform[] | undefined =
    options.platforms;

  const activePlatforms = resolveActivePlatforms({
    rootDir: resolvedRoot,
    mode: options.mode,
    canonicalTemplateRoot: options.canonicalTemplateRoot,
    requestedPlatforms,
  });

  const ctx: ValidationContext = {
    rootDir: resolvedRoot,
    mode: options.mode,
    canonicalTemplateRoot: options.canonicalTemplateRoot,
    requestedPlatforms,
    activePlatforms,
    issues,
    checkedFiles,
  };

  const rootExists = validateStructure(ctx);
  if (rootExists) {
    if (ctx.mode === "project") {
      const parsed = readSddLanguageConfig(resolvedRoot);
      if (parsed !== undefined) {
        checkedFiles.add(SDD_LANGUAGE_CONFIG);
        if (!parsed.ok)
          ctx.issues.push({
            code: "SDD_LANGUAGE_INVALID",
            severity: "error",
            filePath: SDD_LANGUAGE_CONFIG,
            message: parsed.error.message,
            ...("line" in parsed.error ? { line: parsed.error.line } : {}),
          });
      }
    }
    validateDocsAdapter(ctx);
    validateAgents(ctx);
    validateSpecs(ctx);
  }

  const errorCount = issues.filter(
    (issue) => issue.severity === "error",
  ).length;
  const warningCount = issues.filter(
    (issue) => issue.severity === "warning",
  ).length;

  const summary: ValidationSummary = {
    rootDir: resolvedRoot,
    mode: options.mode,
    checkedPlatforms: activePlatforms,
    checkedFiles: checkedFiles.size,
    errorCount,
    warningCount,
  };

  return {
    valid: errorCount === 0,
    issues,
    summary,
  };
}

export function assertValidHarness(
  options: ValidateHarnessOptions,
): ValidationSummary {
  const result = validateHarness(options);
  if (!result.valid) {
    throw new HarnessValidationError(result);
  }
  return result.summary;
}

export function formatValidationReport(result: ValidationResult): string {
  const statusLabel = result.valid ? "PASS" : "FAIL";
  const platformsLabel =
    result.summary.checkedPlatforms.length > 0
      ? result.summary.checkedPlatforms.join(", ")
      : "(none)";
  const headerLines = [
    `SDD Harness Validation: ${statusLabel}`,
    `Mode: ${result.summary.mode}`,
    `Root: ${result.summary.rootDir}`,
    `Platforms: ${platformsLabel}`,
    `Checked files: ${String(result.summary.checkedFiles)} | Errors: ${String(result.summary.errorCount)} | Warnings: ${String(result.summary.warningCount)}`,
  ];

  if (result.issues.length === 0) {
    return `${headerLines.join("\n")}\nNo issues found.`;
  }

  const issueLines = result.issues.map((issue) => {
    const location =
      issue.line !== undefined
        ? `${issue.filePath}:${String(issue.line)}`
        : issue.filePath;
    return `- [${issue.severity.toUpperCase()}] [${issue.code}] ${location} — ${issue.message}`;
  });

  return `${headerLines.join("\n")}\n\nIssues:\n${issueLines.join("\n")}`;
}
