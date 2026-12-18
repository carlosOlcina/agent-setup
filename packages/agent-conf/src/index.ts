export { runCli } from "./cli.js";
export {
  AGENT_PLATFORMS,
  BASE_HARNESS_FILES,
  DSH_PRESET_ID_BY_AGENT,
  PLATFORM_ENTRY_FILES,
  SDD_AGENTS,
  TEMPLATE_FORBIDDEN_DOT_DIRS,
  VALID_FEATURE_STATUSES,
  VALIDATION_RULE_CODES,
} from "./constants.js";
export { CliUsageError, HarnessValidationError } from "./errors.js";
export {
  DEFAULT_SDD_OUTPUT_LANGUAGE,
  SDD_LANGUAGE_CONFIG,
  SDD_OUTPUT_LANGUAGES,
  isSddOutputLanguage,
  parseSddLanguageConfig,
  readSddLanguageConfig,
  type SddOutputLanguage,
} from "./output-language.js";
export {
  parseYamlFrontmatter,
  type FrontmatterObject,
  type FrontmatterParseError,
  type FrontmatterParseResult,
  type FrontmatterScalar,
  type FrontmatterValue,
} from "./parsers/frontmatter.js";
export {
  parseJsonObject,
  type JsonParseError,
  type JsonParseResult,
} from "./parsers/json.js";
export { stripManagedBlocks } from "./parsers/markdown.js";
export {
  parseToml,
  type TomlParseError,
  type TomlParseResult,
  type TomlTable,
  type TomlValue,
} from "./parsers/toml.js";
export {
  parseYaml,
  type YamlObject,
  type YamlParseError,
  type YamlParseResult,
  type YamlScalar,
  type YamlValue,
} from "./parsers/yaml.js";
export type {
  AgentPlatform,
  CliExecutionResult,
  FeatureStatus,
  SddAgentName,
  ValidateHarnessOptions,
  ValidationIssue,
  ValidationMode,
  ValidationResult,
  ValidationRuleCode,
  ValidationSeverity,
  ValidationSummary,
} from "./types.js";
export {
  assertValidHarness,
  formatValidationReport,
  validateHarness,
} from "./validator.js";
export { detectProjectPlatforms } from "./validators/platform-registry.js";
