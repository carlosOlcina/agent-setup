import { detectProjectContext } from "../core/detect/index.js";
import { addPlatforms, initHarness } from "../core/installer.js";
import type {
  CliExecutionResult,
  CliRuntimeDependencies,
  ConflictPolicy,
  ParsedCliArgs,
} from "../interfaces/index.js";
import { runInteractiveFlow } from "../ui/prompts.js";
import {
  formatCliValidationReport,
  formatOperationTextOutput,
} from "../ui/report.js";
import { validateProjectHarness } from "../validator/bridge.js";

export function executeValidateCommand(
  parsed: ParsedCliArgs,
  useColor: boolean,
): CliExecutionResult {
  const result = validateProjectHarness({
    rootDir: parsed.rootDir,
    platforms: parsed.platforms,
  });

  const output = parsed.json
    ? `${JSON.stringify(result, null, 2)}\n`
    : `${formatCliValidationReport(result, { color: useColor })}\n`;

  return {
    exitCode: result.valid ? 0 : 1,
    stdout: output,
    stderr: "",
  };
}

export async function executeNonInteractiveCommand(
  parsed: ParsedCliArgs,
  conflictFlag: Exclude<ConflictPolicy, "prompt"> | undefined,
  useColor: boolean,
): Promise<CliExecutionResult> {
  const detection = detectProjectContext(parsed.rootDir);
  const selectedPlatforms =
    parsed.platforms ??
    (detection.existingPlatforms.length > 0
      ? detection.existingPlatforms
      : (["agents"] as const));

  const result =
    parsed.subcommand === "add"
      ? await addPlatforms({
          rootDir: parsed.rootDir,
          platforms: selectedPlatforms,
          conflictPolicy: conflictFlag ?? "merge",
          dryRun: parsed.dryRun,
          validate: parsed.validate,
        })
      : await initHarness({
          rootDir: parsed.rootDir,
          platforms: selectedPlatforms,
          conflictPolicy: conflictFlag ?? "merge",
          dryRun: parsed.dryRun,
          validate: parsed.validate,
        });

  const output = parsed.json
    ? `${JSON.stringify(result, null, 2)}\n`
    : formatOperationTextOutput(result, { color: useColor });

  const exitCode =
    result.validation !== undefined && !result.validation.valid ? 1 : 0;

  return {
    exitCode,
    stdout: output,
    stderr: "",
  };
}

export async function executeInteractiveCommand(
  parsed: ParsedCliArgs,
  conflictFlag: Exclude<ConflictPolicy, "prompt"> | undefined,
  useColor: boolean,
  deps?: CliRuntimeDependencies,
): Promise<CliExecutionResult> {
  const interactiveResult = await runInteractiveFlow({
    mode: parsed.subcommand === "add" ? "add" : "init",
    initialRootDir: parsed.rootDir,
    preselectedPlatforms: parsed.platforms,
    conflictPolicyFlag: conflictFlag,
    dryRun: parsed.dryRun,
    validate: parsed.validate,
    color: useColor,
    promptAdapter: deps?.promptAdapter,
  });

  const exitCode =
    interactiveResult.validation !== undefined &&
    !interactiveResult.validation.valid
      ? 1
      : 0;

  return {
    exitCode,
    stdout: "",
    stderr: "",
  };
}
