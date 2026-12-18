import fs from "node:fs";
import path from "node:path";
import type {
  AddPlatformsOptions,
  HarnessInstallPlan,
  HarnessOperationResult,
  InitHarnessOptions,
  ValidationResult,
} from "../interfaces/index.js";
import { validateProjectHarness } from "../validator/bridge.js";
import {
  planHarnessInstallation,
  resolveContainedTargetPath,
} from "./planner.js";

export function executeHarnessPlan(
  plan: HarnessInstallPlan,
  options?: {
    readonly dryRun?: boolean;
    readonly validate?: boolean;
  },
): HarnessOperationResult {
  const dryRun = options?.dryRun ?? false;
  const shouldValidate = options?.validate ?? true;

  const writtenFiles: string[] = [];
  const skippedFiles: string[] = [];
  const preservedManagedBlockFiles: string[] = [];

  if (dryRun) {
    for (const op of plan.operations) {
      if (op.action === "skip") {
        skippedFiles.push(op.relativePath);
      } else if (op.preservesManagedBlocks) {
        preservedManagedBlockFiles.push(op.relativePath);
      }
    }

    return {
      command: plan.mode,
      dryRun: true,
      plan,
      writtenFiles,
      skippedFiles,
      preservedManagedBlockFiles,
    };
  }

  fs.mkdirSync(plan.rootDir, { recursive: true });

  for (const op of plan.operations) {
    if (op.action === "skip") {
      skippedFiles.push(op.relativePath);
      continue;
    }

    const targetPath = resolveContainedTargetPath(
      plan.rootDir,
      op.relativePath,
    );
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, op.content, "utf8");
    writtenFiles.push(op.relativePath);
    if (op.preservesManagedBlocks) {
      preservedManagedBlockFiles.push(op.relativePath);
    }
  }

  let validation: ValidationResult | undefined;
  if (shouldValidate) {
    validation = validateProjectHarness({
      rootDir: plan.rootDir,
    });
  }

  return {
    command: plan.mode,
    dryRun: false,
    plan,
    writtenFiles,
    skippedFiles,
    preservedManagedBlockFiles,
    ...(validation !== undefined ? { validation } : {}),
  };
}

export async function initHarness(
  options: InitHarnessOptions,
): Promise<HarnessOperationResult> {
  const plan = planHarnessInstallation({
    mode: "init",
    rootDir: options.rootDir,
    platforms: options.platforms,
    adapterValues: options.adapterValues,
    outputLanguage: options.outputLanguage,
    conflictPolicy: options.conflictPolicy,
  });

  return executeHarnessPlan(plan, {
    dryRun: options.dryRun,
    validate: options.validate,
  });
}

export async function addPlatforms(
  options: AddPlatformsOptions,
): Promise<HarnessOperationResult> {
  const plan = planHarnessInstallation({
    mode: "add",
    rootDir: options.rootDir,
    platforms: options.platforms,
    adapterValues: options.adapterValues,
    outputLanguage: options.outputLanguage,
    conflictPolicy: options.conflictPolicy,
  });

  return executeHarnessPlan(plan, {
    dryRun: options.dryRun,
    validate: options.validate,
  });
}
