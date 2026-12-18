export type {
  AdapterPlaceholderKey,
  AdapterPlaceholderValues,
  ManagedBlock,
  PackageJsonManifest,
  PackageManagerKind,
  ProjectDetectionResult,
  ProjectIdentity,
  ProjectStackKind,
  StackDefaultsProfile,
  SuggestedCommands,
} from "./adapter.interface.js";
export type {
  CliExecutionResult,
  CliRuntimeDependencies,
  CliSubcommand,
  ParsedCliArgs,
} from "./cli.interface.js";
export type {
  AddPlatformsOptions,
  ConflictPolicy,
  HarnessInstallPlan,
  HarnessOperationResult,
  HarnessPlanCandidate,
  InitHarnessOptions,
  PlanHarnessOptions,
  PlannedFileAction,
  PlannedFileOperation,
  SddOutputLanguage,
} from "./harness.interface.js";
export type {
  ConfigConflictItem,
  ConfigConflictKind,
  StructuredParseError,
  StructuredParseResult,
} from "./merge.interface.js";
export type {
  AgentPlatform,
  PlatformAuxiliaryContext,
  PlatformAuxiliaryFilePlan,
  PlatformContentContext,
  PlatformInstallStrategyRegistry,
  PlatformMetadata,
  PlatformPreparedContent,
  PlatformStrategy,
  PlatformTemplateEntry,
  SddAgentName,
} from "./platforms.interface.js";
export type {
  AdapterPromptFieldDescriptor,
  InteractiveRunOptions,
  PromptAdapter,
  PromptOption,
} from "./tui.interface.js";
export type {
  ValidateProjectOptions,
  ValidationIssue,
  ValidationResult,
  ValidationSummary,
} from "./validation.interface.js";
