import {
  ADAPTER_PLACEHOLDER_KEYS,
  PLACEHOLDER_REGEX,
  TODO_ADAPTER_REGEX,
} from "../../const/index.js";
import { TemplateResolutionError } from "../../errors/index.js";
import type {
  AdapterPlaceholderKey,
  AdapterPlaceholderValues,
  ProjectDetectionResult,
  StackDefaultsProfile,
  SuggestedCommands,
} from "../../interfaces/index.js";
import { STACK_PROFILES } from "./stack-profiles.js";
import { validateVerificationCommand } from "./validation.js";

const VALID_PLACEHOLDER_SET = new Set<string>(ADAPTER_PLACEHOLDER_KEYS);

type StaticProfileProperty = Exclude<
  keyof StackDefaultsProfile,
  "architectureSummary" | "toolchainPrinciples"
>;

const PROFILE_FIELD_MAP: readonly (readonly [
  AdapterPlaceholderKey,
  StaticProfileProperty,
])[] = [
  ["LAYER_BOUNDARIES", "layerBoundaries"],
  ["DEPENDENCY_RULES", "dependencyRules"],
  ["CODE_QUALITY_PRINCIPLES", "codeQualityPrinciples"],
  ["ANTI_PATTERN_1", "antiPattern1"],
  ["ANTI_PATTERN_2", "antiPattern2"],
  ["PRIMARY_STACK", "primaryStack"],
  ["TYPING_CONVENTIONS", "typingConventions"],
  ["MODULE_NAMING_STYLE", "moduleNamingStyle"],
  ["MODULE_NAMING_EXAMPLE", "moduleNamingExample"],
  ["UTIL_NAMING_STYLE", "utilNamingStyle"],
  ["UTIL_NAMING_EXAMPLE", "utilNamingExample"],
  ["TYPE_NAMING_STYLE", "typeNamingStyle"],
  ["TYPE_NAMING_EXAMPLE", "typeNamingExample"],
  ["TEST_FILE_PATTERN", "testFilePattern"],
  ["TEST_FILE_EXAMPLE", "testFileExample"],
  ["TEST_CASE_EXAMPLE", "testCaseExample"],
  ["PROJECT_ERROR_HANDLING_NOTES", "errorHandlingNotes"],
];

function buildCompositeVerificationCommand(
  commands: readonly string[],
): string {
  const unique: string[] = [];
  for (const cmd of commands) {
    const trimmed = cmd.trim();
    if (trimmed.length > 0 && !unique.includes(trimmed)) {
      unique.push(trimmed);
    }
  }
  return unique.join(" && ");
}

function pickValue(
  override: string | undefined,
  fallback: string,
  trimValue = true,
): string {
  if (override === undefined) {
    return fallback;
  }
  const candidate = trimValue ? override.trim() : override;
  return candidate.length > 0 ? candidate : fallback;
}

function resolveValidatedCommands(
  detection: ProjectDetectionResult,
  overrides: Partial<AdapterPlaceholderValues>,
): SuggestedCommands & { readonly finalVerification: string } {
  const select = (override: string | undefined, fallback: string): string =>
    override !== undefined ? override.trim() : fallback;

  const lint = select(overrides.LINT_COMMAND, detection.suggestedCommands.lint);
  const typecheck = select(
    overrides.TYPECHECK_COMMAND,
    detection.suggestedCommands.typecheck,
  );
  const test = select(overrides.TEST_COMMAND, detection.suggestedCommands.test);
  const build = select(
    overrides.BUILD_COMMAND,
    detection.suggestedCommands.build,
  );
  const format = select(
    overrides.FORMAT_COMMAND,
    detection.suggestedCommands.format,
  );

  for (const [key, value] of [
    ["LINT_COMMAND", lint],
    ["TYPECHECK_COMMAND", typecheck],
    ["TEST_COMMAND", test],
    ["BUILD_COMMAND", build],
  ] as const) {
    const errorMessage = validateVerificationCommand(value, key);
    if (errorMessage !== undefined) {
      throw new TemplateResolutionError(errorMessage);
    }
  }

  const defaultFinal = buildCompositeVerificationCommand([
    lint,
    typecheck,
    test,
    build,
  ]);
  const finalVerification = select(
    overrides.FINAL_VERIFICATION_COMMAND,
    defaultFinal,
  );
  const finalError = validateVerificationCommand(
    finalVerification,
    "FINAL_VERIFICATION_COMMAND",
  );
  if (finalError !== undefined) {
    throw new TemplateResolutionError(finalError);
  }

  return { lint, typecheck, test, build, format, finalVerification };
}

export function buildDefaultAdapterValues(
  detection: ProjectDetectionResult,
  overrides: Partial<AdapterPlaceholderValues> = {},
): AdapterPlaceholderValues {
  const profile = STACK_PROFILES[detection.stack];
  const commands = resolveValidatedCommands(detection, overrides);
  const projectName = pickValue(overrides.PROJECT_NAME, detection.projectName);
  const projectDescription = pickValue(
    overrides.PROJECT_DESCRIPTION,
    detection.projectDescription,
  );

  const resolved: Record<string, string> = {
    PROJECT_NAME: projectName,
    PROJECT_DESCRIPTION: projectDescription,
    PROJECT_ARCHITECTURE_SUMMARY: pickValue(
      overrides.PROJECT_ARCHITECTURE_SUMMARY,
      profile.architectureSummary(projectName, detection.packageManager),
    ),
    DIRECTORY_TREE: pickValue(
      overrides.DIRECTORY_TREE,
      detection.directoryTree,
      false,
    ),
    TOOLCHAIN_PRINCIPLES: pickValue(
      overrides.TOOLCHAIN_PRINCIPLES,
      profile.toolchainPrinciples(detection.packageManager),
    ),
    CODE_LANGUAGE: pickValue(overrides.CODE_LANGUAGE, "English"),
    DOCS_LANGUAGE: pickValue(overrides.DOCS_LANGUAGE, "strictly in English"),
    FORMAT_COMMAND: commands.format,
    LINT_COMMAND: commands.lint,
    TYPECHECK_COMMAND: commands.typecheck,
    TEST_COMMAND: commands.test,
    BUILD_COMMAND: commands.build,
    FINAL_VERIFICATION_COMMAND: commands.finalVerification,
  };

  for (const [placeholderKey, profileKey] of PROFILE_FIELD_MAP) {
    resolved[placeholderKey] = pickValue(
      overrides[placeholderKey],
      profile[profileKey],
    );
  }

  const values = resolved as AdapterPlaceholderValues;
  for (const key of ADAPTER_PLACEHOLDER_KEYS) {
    if (typeof values[key] !== "string" || values[key].trim().length === 0) {
      throw new TemplateResolutionError(
        `Adapter placeholder "${key}" resolved to an empty value.`,
      );
    }
  }
  return values;
}

export function renderTemplateString(
  template: string,
  values: AdapterPlaceholderValues,
  options?: { readonly jsonEscape?: boolean },
): string {
  const jsonEscape = options?.jsonEscape ?? false;

  PLACEHOLDER_REGEX.lastIndex = 0;
  const rendered = template.replace(PLACEHOLDER_REGEX, (token) => {
    const key = token.slice(2, -2);
    if (!VALID_PLACEHOLDER_SET.has(key)) {
      throw new TemplateResolutionError(
        `Unknown template placeholder "${token}" cannot be resolved.`,
      );
    }
    const rawValue = values[key as AdapterPlaceholderKey];
    if (typeof rawValue !== "string" || rawValue.trim().length === 0) {
      throw new TemplateResolutionError(
        `Missing or empty value for template placeholder "${token}".`,
      );
    }
    return jsonEscape ? JSON.stringify(rawValue).slice(1, -1) : rawValue;
  });

  PLACEHOLDER_REGEX.lastIndex = 0;
  const unresolvedMatch = PLACEHOLDER_REGEX.exec(rendered);
  if (unresolvedMatch !== null) {
    throw new TemplateResolutionError(
      `Unresolved placeholder "${unresolvedMatch[0]}" remains after rendering template.`,
    );
  }

  TODO_ADAPTER_REGEX.lastIndex = 0;
  const todoMatch = TODO_ADAPTER_REGEX.exec(rendered);
  if (todoMatch !== null) {
    throw new TemplateResolutionError(
      `Residual adapter marker "${todoMatch[0]}" remains after rendering template.`,
    );
  }

  if (jsonEscape) {
    try {
      JSON.parse(rendered);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new TemplateResolutionError(
        `Rendered JSON template failed JSON parsing: ${detail}`,
      );
    }
  }

  return rendered;
}
