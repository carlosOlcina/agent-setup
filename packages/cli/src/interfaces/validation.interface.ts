import type { AgentPlatform } from "./platforms.interface.js";

export interface ValidateProjectOptions {
  readonly rootDir: string;
  readonly platforms?: readonly AgentPlatform[];
}

export interface ValidationIssue {
  readonly code: string;
  readonly severity: "error" | "warning";
  readonly message: string;
  readonly filePath: string;
  readonly line?: number;
}

export interface ValidationSummary {
  readonly rootDir: string;
  readonly mode: "template" | "project";
  readonly checkedPlatforms: readonly AgentPlatform[];
  readonly checkedFiles: number;
  readonly errorCount: number;
  readonly warningCount: number;
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ValidationIssue[];
  readonly summary: ValidationSummary;
}
