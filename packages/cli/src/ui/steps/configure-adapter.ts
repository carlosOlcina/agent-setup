import {
  buildDefaultAdapterValues,
  validateNonEmptyText,
  validateVerificationCommand,
} from "../../core/placeholders/index.js";
import type {
  AdapterPlaceholderKey,
  AdapterPromptFieldDescriptor,
  ProjectDetectionResult,
  PromptAdapter,
} from "../../interfaces/index.js";
import { unwrapPrompt } from "../clack-adapter.js";

const VERIFICATION_PROMPT_FIELDS: readonly AdapterPromptFieldDescriptor[] = [
  {
    key: "LINT_COMMAND",
    message: "Lint / static analysis command",
    label: "Lint command",
  },
  {
    key: "TYPECHECK_COMMAND",
    message: "Typecheck / compile command",
    label: "Typecheck command",
  },
  {
    key: "TEST_COMMAND",
    message: "Automated test command",
    label: "Test command",
  },
  {
    key: "BUILD_COMMAND",
    message: "Build command",
    label: "Build command",
  },
];

const ADVANCED_PROMPT_FIELDS: readonly AdapterPromptFieldDescriptor[] = [
  {
    key: "PRIMARY_STACK",
    message: "Primary stack",
    label: "Primary stack",
  },
  {
    key: "FORMAT_COMMAND",
    message: "Format command",
    label: "Format command",
  },
  {
    key: "TYPING_CONVENTIONS",
    message: "Typing and contract conventions",
    label: "Typing conventions",
  },
  {
    key: "MODULE_NAMING_STYLE",
    message: "Domain module naming convention",
    label: "Module naming style",
  },
  {
    key: "TEST_FILE_PATTERN",
    message: "Test file naming pattern",
    label: "Test file pattern",
  },
  {
    key: "PROJECT_ERROR_HANDLING_NOTES",
    message: "Project error handling convention",
    label: "Error handling notes",
  },
];

async function promptValidatedField(
  prompts: PromptAdapter,
  message: string,
  defaultValue: string,
  validate: (value: string | undefined) => string | undefined,
): Promise<string> {
  const raw = unwrapPrompt(
    prompts,
    await prompts.text({
      message,
      placeholder: defaultValue,
      defaultValue,
      initialValue: defaultValue,
      validate,
    }),
  );
  return raw.trim();
}

export async function configureAdapterOverrides(
  prompts: PromptAdapter,
  detection: ProjectDetectionResult,
): Promise<Partial<Record<AdapterPlaceholderKey, string>>> {
  const baseDefaults = buildDefaultAdapterValues(detection);
  const overrides: Partial<Record<AdapterPlaceholderKey, string>> = {};

  overrides.PROJECT_NAME = await promptValidatedField(
    prompts,
    "Project name",
    baseDefaults.PROJECT_NAME,
    (value) => validateNonEmptyText(value, "Project name"),
  );

  overrides.PROJECT_DESCRIPTION = await promptValidatedField(
    prompts,
    "Project description",
    baseDefaults.PROJECT_DESCRIPTION,
    (value) => validateNonEmptyText(value, "Project description"),
  );

  const defaultArchitectureSummary = buildDefaultAdapterValues(detection, {
    PROJECT_NAME: overrides.PROJECT_NAME,
  }).PROJECT_ARCHITECTURE_SUMMARY;

  overrides.PROJECT_ARCHITECTURE_SUMMARY = await promptValidatedField(
    prompts,
    "Architecture summary",
    defaultArchitectureSummary,
    (value) => validateNonEmptyText(value, "Architecture summary"),
  );

  for (const field of VERIFICATION_PROMPT_FIELDS) {
    overrides[field.key] = await promptValidatedField(
      prompts,
      field.message,
      baseDefaults[field.key],
      (value) => validateVerificationCommand(value, field.label),
    );
  }

  const customizeAdvanced = unwrapPrompt(
    prompts,
    await prompts.confirm({
      message:
        "Customize stack label, formatting command, and naming conventions?",
      initialValue: false,
    }),
  );

  if (customizeAdvanced) {
    for (const field of ADVANCED_PROMPT_FIELDS) {
      overrides[field.key] = await promptValidatedField(
        prompts,
        field.message,
        baseDefaults[field.key],
        (value) => validateNonEmptyText(value, field.label),
      );
    }
  }

  return overrides;
}
