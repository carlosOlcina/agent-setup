import path from "node:path";
import {
  DSH_PRESET_ID_BY_AGENT,
  DSH_PRESET_ID_REGEX,
  SDD_AGENTS,
} from "../../constants.js";
import { parseJsonObject } from "../../parsers/json.js";
import { parseYaml, type YamlObject } from "../../parsers/yaml.js";
import type { SddAgentName } from "../../types.js";
import {
  readProjectFile,
  scanNonEnglishContent,
  type ValidationContext,
} from "../structure.validator.js";
import {
  buildAgentSignature,
  isNonEmptyString,
  isPlainRecord,
  platformBaseDir,
  scanForbiddenReferences,
  type ParsedAgentSignature,
} from "./shared.js";

const AGENT_BY_DSH_PRESET_ID: Readonly<Record<string, SddAgentName>> = {
  leader: "leader",
  "spec-author": "spec_author",
  implementer: "implementer",
  reviewer: "reviewer",
  commiter: "commiter",
};

const PRESET_REGISTRY_PLUGIN = "@deepseek-ai/dsh-agent-preset-registry";
const PRESET_PLUGIN = "@deepseek-ai/dsh-agent-preset";
const PERSONA_PLUGIN = "@deepseek-ai/dsh-persona";
const AGENT_INSTRUCTIONS_PLUGIN = "@deepseek-ai/dsh-agent-instructions";
const FS_TOOL_PLUGIN = "@deepseek-ai/dsh-tool-fs";
const BASH_TOOL_PLUGIN = "@deepseek-ai/dsh-tool-bash";
const PWSH_TOOL_PLUGIN = "@deepseek-ai/dsh-tool-pwsh";
const SUBAGENT_TOOL_PLUGIN = "@deepseek-ai/dsh-tool-subagent";
const SUBAGENT_CONTROL_TOOL_PLUGIN = "@deepseek-ai/dsh-tool-subagent-control";

function isYamlObject(value: unknown): value is YamlObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateDshPackageJson(ctx: ValidationContext, baseDir: string): void {
  const pkgPath = `${baseDir}/package.json`;
  const file = readProjectFile(ctx, pkgPath);
  if (!file.exists) {
    return;
  }

  scanForbiddenReferences(ctx, pkgPath, file.content, false);
  scanNonEnglishContent(ctx, pkgPath, file.content, { ignoreFences: false });

  const parsed = parseJsonObject(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid JSON in DeepSeek Harness bundle manifest: ${parsed.error.message}`,
      filePath: pkgPath,
      line: parsed.error.line,
    });
    return;
  }

  if (!isNonEmptyString(parsed.data.name)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `DeepSeek Harness manifest "${pkgPath}" must define a non-empty "name".`,
      filePath: pkgPath,
    });
  }

  const dshObj = parsed.data.dsh;
  const bundleObj = isPlainRecord(dshObj) ? dshObj.bundle : undefined;
  const patchRef = isPlainRecord(bundleObj) ? bundleObj.patch : undefined;

  if (!isNonEmptyString(patchRef)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `DeepSeek Harness manifest "${pkgPath}" must define "dsh.bundle.patch" pointing to "./cordis.patch.yml".`,
      filePath: pkgPath,
    });
    return;
  }

  const resolvedPatch = path.resolve(ctx.rootDir, baseDir, patchRef);
  const expectedPatch = path.resolve(ctx.rootDir, baseDir, "cordis.patch.yml");
  if (resolvedPatch !== expectedPatch) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `DeepSeek Harness manifest "${pkgPath}" dsh.bundle.patch ("${patchRef}") must resolve to "${baseDir}/cordis.patch.yml".`,
      filePath: pkgPath,
    });
  }
}

function validateDshPresetRoleTools(
  ctx: ValidationContext,
  patchPath: string,
  agent: SddAgentName,
  presetId: string,
  children: readonly YamlObject[],
): void {
  const pluginNames = new Set<string>();
  let fsPlugin: YamlObject | undefined;

  for (const child of children) {
    if (typeof child.name === "string") {
      pluginNames.add(child.name);
      if (child.name === FS_TOOL_PLUGIN) {
        fsPlugin = child;
      }
    }
  }

  if (agent === "leader") {
    if (
      !pluginNames.has(SUBAGENT_TOOL_PLUGIN) ||
      !pluginNames.has(SUBAGENT_CONTROL_TOOL_PLUGIN)
    ) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `DeepSeek Harness preset "${presetId}" must include both "${SUBAGENT_TOOL_PLUGIN}" and "${SUBAGENT_CONTROL_TOOL_PLUGIN}".`,
        filePath: patchPath,
      });
    }
    return;
  }

  if (
    pluginNames.has(SUBAGENT_TOOL_PLUGIN) ||
    pluginNames.has(SUBAGENT_CONTROL_TOOL_PLUGIN)
  ) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `DeepSeek Harness preset "${presetId}" must not include subagent delegation plugins.`,
      filePath: patchPath,
    });
  }

  if (agent === "spec_author") {
    if (
      pluginNames.has(BASH_TOOL_PLUGIN) ||
      pluginNames.has(PWSH_TOOL_PLUGIN)
    ) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `DeepSeek Harness preset "${presetId}" must omit shell plugins ("${BASH_TOOL_PLUGIN}", "${PWSH_TOOL_PLUGIN}").`,
        filePath: patchPath,
      });
    }
    return;
  }

  if (agent === "reviewer" || agent === "commiter") {
    const fsConfig = fsPlugin !== undefined ? fsPlugin.config : undefined;
    if (!isYamlObject(fsConfig) || fsConfig.edit !== false) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `DeepSeek Harness preset "${presetId}" must configure "${FS_TOOL_PLUGIN}" with "config.edit: false".`,
        filePath: patchPath,
      });
    }
  }
}

export function validateDshPlatform(
  ctx: ValidationContext,
): readonly ParsedAgentSignature[] {
  const baseDir = platformBaseDir(ctx, "dsh");
  validateDshPackageJson(ctx, baseDir);

  const patchPath = `${baseDir}/cordis.patch.yml`;
  const file = readProjectFile(ctx, patchPath);
  if (!file.exists) {
    return [];
  }

  scanForbiddenReferences(ctx, patchPath, file.content, false);
  scanNonEnglishContent(ctx, patchPath, file.content, { ignoreFences: true });

  const parsed = parseYaml(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid YAML in DeepSeek Harness Cordis patch: ${parsed.error.message}`,
      filePath: patchPath,
      line: parsed.error.line,
    });
    return [];
  }

  if (!isYamlObject(parsed.data) || !Array.isArray(parsed.data.insert)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `DeepSeek Harness Cordis patch "${patchPath}" must define a top-level "insert" sequence.`,
      filePath: patchPath,
    });
    return [];
  }

  const insertEntries = parsed.data.insert.filter((item): item is YamlObject =>
    isYamlObject(item),
  );

  const registryEntry = insertEntries.find(
    (entry) =>
      entry.id === "agent-preset-registry" &&
      entry.name === PRESET_REGISTRY_PLUGIN,
  );
  const registryConfig =
    registryEntry !== undefined ? registryEntry.config : undefined;
  if (!isYamlObject(registryConfig) || registryConfig.default !== "leader") {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `DeepSeek Harness patch "${patchPath}" must override id "agent-preset-registry" ("${PRESET_REGISTRY_PLUGIN}") with "config.default: leader".`,
      filePath: patchPath,
    });
  }

  const seenPresetIds = new Set<string>();
  const signatures: ParsedAgentSignature[] = [];
  const allowCustomEntries =
    ctx.mode === "project" && ctx.canonicalTemplateRoot === undefined;

  for (const entry of insertEntries) {
    if (
      entry.id === "agent-preset-registry" &&
      entry.name === PRESET_REGISTRY_PLUGIN
    ) {
      continue;
    }

    if (entry.name !== PRESET_PLUGIN) {
      const entryId = typeof entry.id === "string" ? entry.id : "";
      if (
        !allowCustomEntries ||
        entryId === "secure-auditer" ||
        entryId === "skill-generator"
      ) {
        ctx.issues.push({
          code: "AGENT_UNEXPECTED_FILE",
          severity: "error",
          message: `Unexpected DeepSeek Harness Cordis insert entry "${String(entry.name)}"; only "${PRESET_REGISTRY_PLUGIN}" and the 5 SDD "${PRESET_PLUGIN}" entries are permitted.`,
          filePath: patchPath,
        });
      }
      continue;
    }

    const config = entry.config;
    if (!isYamlObject(config)) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `DeepSeek Harness preset entry is missing a "config" object.`,
        filePath: patchPath,
      });
      continue;
    }

    const presetId = config.id;
    if (typeof presetId !== "string" || !DSH_PRESET_ID_REGEX.test(presetId)) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `DeepSeek Harness preset "config.id" ("${String(presetId)}") must match ^[a-z0-9-]+$.`,
        filePath: patchPath,
      });
      continue;
    }

    const mappedAgent = AGENT_BY_DSH_PRESET_ID[presetId];
    if (mappedAgent === undefined) {
      if (
        !allowCustomEntries ||
        presetId === "secure-auditer" ||
        presetId === "skill-generator"
      ) {
        ctx.issues.push({
          code: "AGENT_UNEXPECTED_FILE",
          severity: "error",
          message: `Unexpected DeepSeek Harness preset id "${presetId}"; only the 5 pure SDD presets are permitted.`,
          filePath: patchPath,
        });
      }
      continue;
    }

    if (seenPresetIds.has(presetId)) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `Duplicate DeepSeek Harness preset id "${presetId}".`,
        filePath: patchPath,
      });
      continue;
    }
    seenPresetIds.add(presetId);

    if (!isNonEmptyString(config.name)) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `DeepSeek Harness preset "${presetId}" must define a non-empty "config.name".`,
        filePath: patchPath,
      });
    }

    if (!isNonEmptyString(config.description)) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `DeepSeek Harness preset "${presetId}" must define a non-empty "config.description".`,
        filePath: patchPath,
      });
    }

    if (
      typeof config.order !== "number" ||
      !Number.isInteger(config.order) ||
      config.order < 1
    ) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `DeepSeek Harness preset "${presetId}" must define a positive integer "config.order".`,
        filePath: patchPath,
      });
    }

    if (!Array.isArray(entry.children)) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `DeepSeek Harness preset "${presetId}" must define a "children" plugin list.`,
        filePath: patchPath,
      });
      continue;
    }

    const children = entry.children.filter((child): child is YamlObject =>
      isYamlObject(child),
    );

    const personaPlugin = children.find(
      (child) => child.name === PERSONA_PLUGIN,
    );
    const personaConfig =
      personaPlugin !== undefined ? personaPlugin.config : undefined;
    const personaPrefix =
      isYamlObject(personaConfig) && typeof personaConfig.prefix === "string"
        ? personaConfig.prefix
        : "";

    if (personaPrefix.trim().length === 0) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `DeepSeek Harness preset "${presetId}" must include "${PERSONA_PLUGIN}" with a non-empty "config.prefix".`,
        filePath: patchPath,
      });
    }

    const hasInstructions = children.some(
      (child) => child.name === AGENT_INSTRUCTIONS_PLUGIN,
    );
    if (!hasInstructions) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `DeepSeek Harness preset "${presetId}" must include "${AGENT_INSTRUCTIONS_PLUGIN}".`,
        filePath: patchPath,
      });
    }

    validateDshPresetRoleTools(ctx, patchPath, mappedAgent, presetId, children);

    if (personaPrefix.trim().length > 0) {
      signatures.push(
        buildAgentSignature(ctx, "dsh", mappedAgent, patchPath, personaPrefix),
      );
    }
  }

  for (const agent of SDD_AGENTS) {
    const expectedPresetId = DSH_PRESET_ID_BY_AGENT[agent];
    if (!seenPresetIds.has(expectedPresetId)) {
      ctx.issues.push({
        code: "AGENT_MISSING_FILE",
        severity: "error",
        message: `Missing required DeepSeek Harness preset "${expectedPresetId}" for SDD agent "${agent}".`,
        filePath: patchPath,
      });
    }
  }

  return signatures;
}
