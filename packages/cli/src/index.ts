export { runCli } from "./cli.js";
export {
  ADAPTER_PLACEHOLDER_KEYS,
  AGENT_PLATFORMS,
  CLI_BIN_NAMES,
  PACKAGE_NAME,
  PACKAGE_VERSION,
  PLATFORM_ENTRY_FILES,
  PLATFORM_METADATA,
  SDD_AGENTS,
} from "./const/index.js";
export { detectProjectContext } from "./core/detect/index.js";
export { addPlatforms, initHarness } from "./core/installer.js";
export {
  extractManagedBlocks,
  preserveManagedBlocks,
} from "./core/managed-blocks.js";
export {
  buildDefaultAdapterValues,
  renderTemplateString,
  validateVerificationCommand,
} from "./core/placeholders/index.js";
export { planHarnessInstallation } from "./core/planner.js";
export {
  createPlatformStrategyRegistry,
  getPlatformStrategy,
  PLATFORM_STRATEGIES,
} from "./core/platforms/index.js";
export {
  CliCancelledError,
  CliUsageError,
  ConfigConflictError,
  HarnessValidationError,
  TemplateResolutionError,
} from "./errors/index.js";
export type {
  AdapterPlaceholderKey,
  AdapterPlaceholderValues,
  AddPlatformsOptions,
  AgentPlatform,
  CliExecutionResult,
  CliRuntimeDependencies,
  ConfigConflictItem,
  ConfigConflictKind,
  ConflictPolicy,
  HarnessInstallPlan,
  HarnessOperationResult,
  InitHarnessOptions,
  ManagedBlock,
  PlanHarnessOptions,
  PlannedFileAction,
  PlannedFileOperation,
  PlatformAuxiliaryContext,
  PlatformAuxiliaryFilePlan,
  PlatformContentContext,
  PlatformInstallStrategyRegistry,
  PlatformMetadata,
  PlatformPreparedContent,
  PlatformStrategy,
  PlatformTemplateEntry,
  ProjectDetectionResult,
  ProjectStackKind,
  PromptAdapter,
  PromptOption,
  SddAgentName,
  SddOutputLanguage,
  StructuredParseError,
  StructuredParseResult,
  ValidateProjectOptions,
  ValidationIssue,
  ValidationResult,
  ValidationSummary,
} from "./interfaces/index.js";
export { formatCliValidationReport } from "./ui/report.js";
export { validateProjectHarness } from "./validator/bridge.js";
