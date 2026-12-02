import type { AgentPlatform } from "./platforms.interface.js";

export type ProjectStackKind =
  "node-ts" | "node-js" | "python" | "go" | "rust" | "generic";

export type PackageManagerKind = "pnpm" | "yarn" | "bun" | "npm" | "none";

export type AdapterPlaceholderKey =
  | "PROJECT_NAME"
  | "PROJECT_DESCRIPTION"
  | "PROJECT_ARCHITECTURE_SUMMARY"
  | "DIRECTORY_TREE"
  | "TOOLCHAIN_PRINCIPLES"
  | "LAYER_BOUNDARIES"
  | "DEPENDENCY_RULES"
  | "CODE_QUALITY_PRINCIPLES"
  | "ANTI_PATTERN_1"
  | "ANTI_PATTERN_2"
  | "CODE_LANGUAGE"
  | "DOCS_LANGUAGE"
  | "PRIMARY_STACK"
  | "FORMAT_COMMAND"
  | "LINT_COMMAND"
  | "TYPING_CONVENTIONS"
  | "MODULE_NAMING_STYLE"
  | "MODULE_NAMING_EXAMPLE"
  | "UTIL_NAMING_STYLE"
  | "UTIL_NAMING_EXAMPLE"
  | "TYPE_NAMING_STYLE"
  | "TYPE_NAMING_EXAMPLE"
  | "TEST_FILE_PATTERN"
  | "TEST_FILE_EXAMPLE"
  | "TEST_CASE_EXAMPLE"
  | "PROJECT_ERROR_HANDLING_NOTES"
  | "TYPECHECK_COMMAND"
  | "TEST_COMMAND"
  | "BUILD_COMMAND"
  | "FINAL_VERIFICATION_COMMAND";

export type AdapterPlaceholderValues = Readonly<
  Record<AdapterPlaceholderKey, string>
>;

export interface ManagedBlock {
  readonly id: string;
  readonly raw: string;
}

export interface SuggestedCommands {
  readonly lint: string;
  readonly typecheck: string;
  readonly test: string;
  readonly build: string;
  readonly format: string;
}

export interface ProjectDetectionResult {
  readonly rootDir: string;
  readonly stack: ProjectStackKind;
  readonly packageManager: PackageManagerKind;
  readonly projectName: string;
  readonly projectDescription: string;
  readonly directoryTree: string;
  readonly existingPlatforms: readonly AgentPlatform[];
  readonly existingFiles: readonly string[];
  readonly agentsManagedBlocks: readonly ManagedBlock[];
  readonly suggestedCommands: SuggestedCommands;
}

export interface StackDefaultsProfile {
  readonly primaryStack: string;
  readonly architectureSummary: (projectName: string, pm: string) => string;
  readonly toolchainPrinciples: (pm: string) => string;
  readonly layerBoundaries: string;
  readonly dependencyRules: string;
  readonly codeQualityPrinciples: string;
  readonly antiPattern1: string;
  readonly antiPattern2: string;
  readonly typingConventions: string;
  readonly moduleNamingStyle: string;
  readonly moduleNamingExample: string;
  readonly utilNamingStyle: string;
  readonly utilNamingExample: string;
  readonly typeNamingStyle: string;
  readonly typeNamingExample: string;
  readonly testFilePattern: string;
  readonly testFileExample: string;
  readonly testCaseExample: string;
  readonly errorHandlingNotes: string;
}

export interface PackageJsonManifest {
  readonly name?: unknown;
  readonly description?: unknown;
  readonly packageManager?: unknown;
  readonly scripts?: Record<string, unknown>;
  readonly dependencies?: Record<string, unknown>;
  readonly devDependencies?: Record<string, unknown>;
}

export interface ProjectIdentity {
  readonly projectName: string;
  readonly projectDescription: string;
}
