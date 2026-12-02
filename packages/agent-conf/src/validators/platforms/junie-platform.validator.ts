import path from "node:path";
import { SDD_AGENTS } from "../../constants.js";
import { parseYamlFrontmatter } from "../../parsers/frontmatter.js";
import { parseJsonObject } from "../../parsers/json.js";
import type { SddAgentName } from "../../types.js";
import {
  isExistingFile,
  readProjectFile,
  scanNonEnglishContent,
  type ValidationContext,
} from "../structure.validator.js";
import {
  buildAgentSignature,
  isNonEmptyString,
  isStringArray,
  platformBaseDir,
  scanForbiddenReferences,
  validateDirectoryMembership,
  validateLeaderRuleBody,
  type ParsedAgentSignature,
} from "./shared.js";

function validateJunieConfig(ctx: ValidationContext, baseDir: string): void {
  const overridePath = `${baseDir}/AGENTS.md`;
  if (isExistingFile(path.join(ctx.rootDir, overridePath))) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `"${overridePath}" must not exist because it overrides root "AGENTS.md" in JetBrains Junie.`,
      filePath: overridePath,
    });
  }

  const configPath = `${baseDir}/config.json`;
  const file = readProjectFile(ctx, configPath);
  if (!file.exists) {
    return;
  }

  scanForbiddenReferences(ctx, configPath, file.content, false);
  scanNonEnglishContent(ctx, configPath, file.content, { ignoreFences: false });

  const parsed = parseJsonObject(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid JSON in JetBrains Junie config: ${parsed.error.message}`,
      filePath: configPath,
      line: parsed.error.line,
    });
  }
}

function validateJunieLeaderRule(
  ctx: ValidationContext,
  baseDir: string,
): void {
  const rulePath = `${baseDir}/rules/sdd-leader.md`;
  const file = readProjectFile(ctx, rulePath);
  if (!file.exists) {
    return;
  }

  scanForbiddenReferences(ctx, rulePath, file.content, false);
  scanNonEnglishContent(ctx, rulePath, file.content, { ignoreFences: true });
  validateLeaderRuleBody(ctx, rulePath, file.content, "JetBrains Junie");
}

function validateJunieAgentFile(
  ctx: ValidationContext,
  agentsDir: string,
  agent: SddAgentName,
): ParsedAgentSignature | null {
  const relativePath = `${agentsDir}/${agent}.md`;
  const file = readProjectFile(ctx, relativePath);
  if (!file.exists) {
    return null;
  }

  scanForbiddenReferences(ctx, relativePath, file.content, false);
  scanNonEnglishContent(ctx, relativePath, file.content, {
    ignoreFences: true,
  });

  const parsed = parseYamlFrontmatter(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid YAML frontmatter in JetBrains Junie agent: ${parsed.error.message}`,
      filePath: relativePath,
      line: parsed.error.line,
    });
    return null;
  }

  const { data, body } = parsed;
  if (data.name !== agent) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `JetBrains Junie agent frontmatter "name" must equal "${agent}".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.description)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `JetBrains Junie agent "${agent}" must define a non-empty "description".`,
      filePath: relativePath,
    });
  }

  const tools = isStringArray(data.tools) ? data.tools : null;
  if (tools === null || tools.length === 0) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `JetBrains Junie agent "${agent}" must define a non-empty "tools" list.`,
      filePath: relativePath,
    });
  }

  const disallowedTools =
    data.disallowedTools === undefined
      ? []
      : isStringArray(data.disallowedTools)
        ? data.disallowedTools
        : null;

  if (disallowedTools === null) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `JetBrains Junie agent "${agent}" "disallowedTools" must be a list of tool names.`,
      filePath: relativePath,
    });
  }

  if (tools !== null && disallowedTools !== null) {
    const toolSet = new Set(tools);
    const disallowedSet = new Set(disallowedTools);

    if (agent === "spec_author") {
      if (toolSet.has("Bash") || !disallowedSet.has("Bash")) {
        ctx.issues.push({
          code: "AGENT_ROLE_TOOL_VIOLATION",
          severity: "error",
          message: `JetBrains Junie "spec_author" must omit "Bash" from tools and include "Bash" in disallowedTools.`,
          filePath: relativePath,
        });
      }
    }

    if (agent === "reviewer" || agent === "commiter") {
      if (toolSet.has("Edit") || !disallowedSet.has("Edit")) {
        ctx.issues.push({
          code: "AGENT_ROLE_TOOL_VIOLATION",
          severity: "error",
          message: `JetBrains Junie "${agent}" must omit "Edit" from tools and include "Edit" in disallowedTools.`,
          filePath: relativePath,
        });
      }
    }
  }

  return buildAgentSignature(ctx, "junie", agent, relativePath, body);
}

export function validateJuniePlatform(
  ctx: ValidationContext,
): readonly ParsedAgentSignature[] {
  const baseDir = platformBaseDir(ctx, "junie");
  const agentsDir = `${baseDir}/agents`;

  validateJunieConfig(ctx, baseDir);
  validateJunieLeaderRule(ctx, baseDir);
  validateDirectoryMembership(
    ctx,
    agentsDir,
    SDD_AGENTS.map((agent) => `${agent}.md`),
  );

  const signatures: ParsedAgentSignature[] = [];
  for (const agent of SDD_AGENTS) {
    const signature = validateJunieAgentFile(ctx, agentsDir, agent);
    if (signature !== null) {
      signatures.push(signature);
    }
  }
  return signatures;
}
