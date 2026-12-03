import { PACKAGE_NAME, PLATFORM_METADATA } from "../const/index.js";
import type {
  HarnessInstallPlan,
  HarnessOperationResult,
  ValidationResult,
} from "../interfaces/index.js";
import { createColorizer } from "./banner.js";

export function formatPlanSummary(
  plan: HarnessInstallPlan,
  options?: { readonly color?: boolean },
): string {
  const c = createColorizer(options?.color ?? true);
  const platformLabels = plan.platforms
    .map((id) => PLATFORM_METADATA[id].label)
    .join(", ");

  const lines: string[] = [
    `${c.bold("Mode:")} ${plan.mode}`,
    `${c.bold("Target:")} ${plan.rootDir}`,
    `${c.bold("Platforms:")} ${platformLabels}`,
    `${c.bold("Operations:")} ${c.green(`${String(plan.counts.create)} create`)} | ${c.cyan(`${String(plan.counts.merge)} merge`)} | ${c.yellow(`${String(plan.counts.overwrite)} overwrite`)} | ${c.dim(`${String(plan.counts.skip)} skip`)}`,
  ];

  const preserved = plan.operations.filter((op) => op.preservesManagedBlocks);
  if (preserved.length > 0) {
    lines.push(
      `${c.cyan("Managed blocks:")} preserved in ${preserved.map((op) => op.relativePath).join(", ")}`,
    );
  }

  const activeOps = plan.operations.filter((op) => op.action !== "skip");
  if (activeOps.length > 0) {
    lines.push("");
    const previewLimit = 14;
    for (const op of activeOps.slice(0, previewLimit)) {
      const tag =
        op.action === "create"
          ? c.green("[create]")
          : op.action === "merge"
            ? c.cyan("[merge]")
            : c.yellow("[overwrite]");
      lines.push(`  ${tag} ${op.relativePath}`);
    }
    if (activeOps.length > previewLimit) {
      lines.push(
        c.dim(
          `  ... and ${String(activeOps.length - previewLimit)} more file(s)`,
        ),
      );
    }
  }

  return lines.join("\n");
}

export function formatCliValidationReport(
  result: ValidationResult,
  options?: { readonly color?: boolean },
): string {
  const c = createColorizer(options?.color ?? true);
  const statusLabel = result.valid
    ? c.green(c.bold("PASS"))
    : c.red(c.bold("FAIL"));
  const platformsLabel =
    result.summary.checkedPlatforms.length > 0
      ? result.summary.checkedPlatforms.join(", ")
      : "(none)";

  const headerLines = [
    `${c.bold("SDD Harness Validation:")} ${statusLabel}`,
    `${c.dim("Mode:")} ${result.summary.mode}`,
    `${c.dim("Root:")} ${result.summary.rootDir}`,
    `${c.dim("Platforms:")} ${platformsLabel}`,
    `${c.dim("Checked files:")} ${String(result.summary.checkedFiles)} | ${c.red(`Errors: ${String(result.summary.errorCount)}`)} | ${c.yellow(`Warnings: ${String(result.summary.warningCount)}`)}`,
  ];

  if (result.issues.length === 0) {
    return `${headerLines.join("\n")}\n${c.green("No issues found.")}`;
  }

  const issueLines = result.issues.map((issue) => {
    const location =
      issue.line !== undefined
        ? `${issue.filePath}:${String(issue.line)}`
        : issue.filePath;
    const badge =
      issue.severity === "error"
        ? c.red(`[${issue.severity.toUpperCase()}]`)
        : c.yellow(`[${issue.severity.toUpperCase()}]`);
    return `- ${badge} ${c.cyan(`[${issue.code}]`)} ${location} — ${issue.message}`;
  });

  return `${headerLines.join("\n")}\n\n${c.bold("Issues:")}\n${issueLines.join("\n")}`;
}

export function formatOperationTextOutput(
  result: HarnessOperationResult,
  options?: { readonly color?: boolean },
): string {
  const useColor = options?.color ?? true;
  const c = createColorizer(useColor);
  const header = result.dryRun
    ? `${c.cyan(c.bold(`${PACKAGE_NAME} ${result.command} (dry-run)`))}`
    : `${c.green(c.bold(`${PACKAGE_NAME} ${result.command} complete`))}`;

  const sections: string[] = [
    header,
    formatPlanSummary(result.plan, { color: useColor }),
  ];

  if (result.preservedManagedBlockFiles.length > 0) {
    sections.push(
      `${c.cyan("Preserved managed blocks:")} ${result.preservedManagedBlockFiles.join(", ")}`,
    );
  }

  if (result.validation !== undefined) {
    sections.push(
      "",
      formatCliValidationReport(result.validation, { color: useColor }),
    );
  }

  return `${sections.join("\n")}\n`;
}
