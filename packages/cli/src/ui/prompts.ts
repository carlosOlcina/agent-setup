import path from "node:path";
import { PACKAGE_NAME } from "../const/index.js";
import { detectProjectContext } from "../core/detect/index.js";
import { executeHarnessPlan } from "../core/installer.js";
import { validateNonEmptyText } from "../core/placeholders/index.js";
import {
  inspectHarnessInstallation,
  planHarnessInstallation,
} from "../core/planner.js";
import type {
  AdapterPlaceholderKey,
  HarnessOperationResult,
  InteractiveRunOptions,
} from "../interfaces/index.js";
import { createColorizer, formatBanner } from "./banner.js";
import { createClackPromptAdapter, unwrapPrompt } from "./clack-adapter.js";
import { formatCliValidationReport, formatPlanSummary } from "./report.js";
import { configureAdapterOverrides } from "./steps/configure-adapter.js";
import { resolveConflictPolicy } from "./steps/resolve-conflicts.js";
import { selectOutputLanguage } from "./steps/select-language.js";
import { selectTargetPlatforms } from "./steps/select-platforms.js";

export async function runInteractiveFlow(
  options: InteractiveRunOptions,
): Promise<HarnessOperationResult> {
  const prompts = options.promptAdapter ?? createClackPromptAdapter();
  const c = createColorizer(options.color);

  prompts.intro(formatBanner({ color: options.color }));

  const rawTargetDir = unwrapPrompt(
    prompts,
    await prompts.text({
      message: "Target repository directory",
      placeholder: options.initialRootDir,
      defaultValue: options.initialRootDir,
      initialValue: options.initialRootDir,
      validate: (value) => validateNonEmptyText(value, "Target directory"),
    }),
  );
  const resolvedRoot = path.resolve(
    options.initialRootDir,
    rawTargetDir.trim(),
  );

  const detectSpin = prompts.spinner();
  detectSpin.start("Inspecting repository stack and existing platforms...");
  const detection = detectProjectContext(resolvedRoot);
  detectSpin.stop(
    `Detected ${c.cyan(detection.stack)} project (${c.bold(detection.projectName)})`,
  );

  const selectedPlatforms = await selectTargetPlatforms(
    prompts,
    options.mode,
    detection,
    options.preselectedPlatforms,
  );

  const probePlan = inspectHarnessInstallation({
    mode: options.mode,
    rootDir: resolvedRoot,
    platforms: selectedPlatforms,
    conflictPolicy: options.conflictPolicyFlag ?? "skip",
  });

  const needsAdapterConfig =
    options.mode === "init" ||
    probePlan.operations.some(
      (op) => op.category === "adapter" && op.action === "create",
    );

  const overrides: Partial<Record<AdapterPlaceholderKey, string>> =
    needsAdapterConfig
      ? await configureAdapterOverrides(prompts, detection)
      : {};

  const conflictPolicy = await resolveConflictPolicy(
    prompts,
    options.mode,
    detection,
    probePlan,
    options.conflictPolicyFlag,
  );
  const outputLanguage = await selectOutputLanguage(
    prompts,
    resolvedRoot,
    options.mode,
  );

  const finalPlan = planHarnessInstallation({
    mode: options.mode,
    rootDir: resolvedRoot,
    platforms: selectedPlatforms,
    adapterValues: overrides,
    outputLanguage,
    conflictPolicy,
  });

  prompts.note(
    formatPlanSummary(finalPlan, { color: options.color }),
    options.dryRun
      ? "Planned SDD Harness Changes (Dry Run)"
      : "Planned SDD Harness Changes",
  );

  if (options.dryRun) {
    prompts.outro(
      c.cyan("Dry run complete — zero files were created or modified."),
    );
    return executeHarnessPlan(finalPlan, {
      dryRun: true,
      validate: false,
    });
  }

  const writeSpin = prompts.spinner();
  writeSpin.start("Writing SDD harness and platform files...");
  const result = executeHarnessPlan(finalPlan, {
    dryRun: false,
    validate: options.validate,
  });

  if (result.preservedManagedBlockFiles.length > 0) {
    writeSpin.message(
      `Preserved managed blocks in ${result.preservedManagedBlockFiles.join(", ")}`,
    );
  }

  if (result.validation !== undefined && !result.validation.valid) {
    writeSpin.stop(
      c.yellow(
        `Wrote ${String(result.writtenFiles.length)} file(s); harness validation reported ${String(result.validation.summary.errorCount)} error(s).`,
      ),
    );
    prompts.log.error(
      formatCliValidationReport(result.validation, { color: options.color }),
    );
    prompts.outro(
      c.red(
        `${PACKAGE_NAME} finished with validation errors. Resolve the issues above and re-run \`npx ${PACKAGE_NAME} validate\`.`,
      ),
    );
    return result;
  }

  writeSpin.stop(
    c.green(
      `Wrote ${String(result.writtenFiles.length)} file(s), skipped ${String(result.skippedFiles.length)} file(s).`,
    ),
  );
  if (result.validation !== undefined) {
    prompts.log.success(
      formatCliValidationReport(result.validation, { color: options.color }),
    );
  }
  prompts.outro(
    c.green(
      `SDD harness ready! Run \`npx ${PACKAGE_NAME} validate\` anytime to verify harness health.`,
    ),
  );
  return result;
}
