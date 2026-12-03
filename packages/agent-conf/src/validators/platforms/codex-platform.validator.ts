import { SDD_AGENTS } from "../../constants.js";
import { parseToml, type TomlTable } from "../../parsers/toml.js";
import type { SddAgentName } from "../../types.js";
import {
  readProjectFile,
  scanNonEnglishContent,
  type ValidationContext,
} from "../structure.validator.js";
import {
  buildAgentSignature,
  isNonEmptyString,
  platformBaseDir,
  scanForbiddenReferences,
  validateDirectoryMembership,
  type ParsedAgentSignature,
} from "./shared.js";

function isTomlTable(value: unknown): value is TomlTable {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateCodexConfig(ctx: ValidationContext, codexDir: string): void {
  const configPath = `${codexDir}/config.toml`;
  const file = readProjectFile(ctx, configPath);
  if (!file.exists) {
    return;
  }

  scanForbiddenReferences(ctx, configPath, file.content, false);
  scanNonEnglishContent(ctx, configPath, file.content, {
    ignoreFences: false,
  });

  const parsed = parseToml(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid TOML in Codex config: ${parsed.error.message}`,
      filePath: configPath,
      line: parsed.error.line,
    });
    return;
  }

  const features = parsed.data.features;
  if (!isTomlTable(features) || features.multi_agent !== true) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Codex config "${configPath}" must set features.multi_agent = true.`,
      filePath: configPath,
    });
  }

  const agents = parsed.data.agents;
  if (!isTomlTable(agents) || agents.enabled !== true) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Codex config "${configPath}" must set agents.enabled = true.`,
      filePath: configPath,
    });
  }

  const maxThreads = isTomlTable(agents)
    ? agents.max_concurrent_threads_per_session
    : undefined;
  if (
    typeof maxThreads !== "number" ||
    !Number.isInteger(maxThreads) ||
    maxThreads < 1
  ) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Codex config "${configPath}" must set agents.max_concurrent_threads_per_session >= 1.`,
      filePath: configPath,
    });
  }
}

function validateCodexAgentFile(
  ctx: ValidationContext,
  codexAgentsDir: string,
  agent: SddAgentName,
): ParsedAgentSignature | null {
  const relativePath = `${codexAgentsDir}/${agent}.toml`;
  const file = readProjectFile(ctx, relativePath);
  if (!file.exists) {
    return null;
  }

  scanForbiddenReferences(ctx, relativePath, file.content, false);
  scanNonEnglishContent(ctx, relativePath, file.content, {
    ignoreFences: true,
  });

  const parsed = parseToml(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid TOML in Codex agent: ${parsed.error.message}`,
      filePath: relativePath,
      line: parsed.error.line,
    });
    return null;
  }

  const { data } = parsed;
  if (data.name !== agent) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Codex agent "name" must equal "${agent}".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.description)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Codex agent "${agent}" must define a non-empty "description".`,
      filePath: relativePath,
    });
  }

  const instructions =
    typeof data.developer_instructions === "string"
      ? data.developer_instructions
      : "";
  if (instructions.trim().length === 0) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Codex agent "${agent}" must define non-empty "developer_instructions".`,
      filePath: relativePath,
    });
  }

  if (agent === "spec_author") {
    const features = data.features;
    if (!isTomlTable(features) || features.shell_tool !== false) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `Codex "spec_author" must disable shell access with [features] shell_tool = false.`,
        filePath: relativePath,
      });
    }
  }

  return buildAgentSignature(ctx, "codex", agent, relativePath, instructions);
}

export function validateCodexPlatform(
  ctx: ValidationContext,
): readonly ParsedAgentSignature[] {
  const baseDir = platformBaseDir(ctx, "codex");
  const agentsDir = `${baseDir}/agents`;

  validateCodexConfig(ctx, baseDir);
  validateDirectoryMembership(
    ctx,
    agentsDir,
    SDD_AGENTS.map((agent) => `${agent}.toml`),
  );

  const signatures: ParsedAgentSignature[] = [];
  for (const agent of SDD_AGENTS) {
    const signature = validateCodexAgentFile(ctx, agentsDir, agent);
    if (signature !== null) {
      signatures.push(signature);
    }
  }
  return signatures;
}
