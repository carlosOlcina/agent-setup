import type { AdapterPlaceholderValues } from "./adapter.interface.js";
import type { AgentPlatform } from "./platforms.interface.js";
import type { ValidationResult } from "./validation.interface.js";

export type ConflictPolicy = "prompt" | "merge" | "overwrite" | "skip";
export type SddOutputLanguage = "en" | "es";

export type PlannedFileAction = "create" | "merge" | "overwrite" | "skip";

export interface PlannedFileOperation {
  readonly relativePath: string;
  readonly action: PlannedFileAction;
  readonly preservesManagedBlocks: boolean;
  readonly category: "core" | "adapter" | "platform";
  readonly platform?: AgentPlatform;
  readonly content: string;
}

export interface HarnessPlanCandidate {
  readonly templateRel: string;
  readonly projectRel: string;
  readonly category: "core" | "adapter" | "platform";
  readonly platform?: AgentPlatform;
}

export interface HarnessInstallPlan {
  readonly mode: "init" | "add";
  readonly rootDir: string;
  readonly platforms: readonly AgentPlatform[];
  readonly operations: readonly PlannedFileOperation[];
  readonly counts: {
    readonly create: number;
    readonly merge: number;
    readonly overwrite: number;
    readonly skip: number;
  };
}

export interface InitHarnessOptions {
  readonly outputLanguage?: SddOutputLanguage;
  readonly rootDir: string;
  readonly platforms: readonly AgentPlatform[];
  readonly adapterValues?: Partial<AdapterPlaceholderValues>;
  readonly conflictPolicy?: Exclude<ConflictPolicy, "prompt">;
  readonly dryRun?: boolean;
  readonly validate?: boolean;
}

export interface AddPlatformsOptions {
  readonly outputLanguage?: SddOutputLanguage;
  readonly rootDir: string;
  readonly platforms: readonly AgentPlatform[];
  readonly adapterValues?: Partial<AdapterPlaceholderValues>;
  readonly conflictPolicy?: Exclude<ConflictPolicy, "prompt">;
  readonly dryRun?: boolean;
  readonly validate?: boolean;
}

export interface PlanHarnessOptions {
  readonly outputLanguage?: SddOutputLanguage;
  readonly mode: "init" | "add";
  readonly rootDir: string;
  readonly platforms: readonly AgentPlatform[];
  readonly adapterValues?: Partial<AdapterPlaceholderValues>;
  readonly conflictPolicy?: Exclude<ConflictPolicy, "prompt">;
  readonly templateRoot?: string;
}

export interface HarnessOperationResult {
  readonly command: "init" | "add";
  readonly dryRun: boolean;
  readonly plan: HarnessInstallPlan;
  readonly writtenFiles: readonly string[];
  readonly skippedFiles: readonly string[];
  readonly preservedManagedBlockFiles: readonly string[];
  readonly validation?: ValidationResult;
}
