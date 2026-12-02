import { SDD_AGENTS } from "../../constants.js";
import { parseYamlFrontmatter } from "../../parsers/frontmatter.js";
import type { SddAgentName } from "../../types.js";
import {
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

function validateLeaderRule(ctx: ValidationContext, baseDir: string): void {
  const rulePath = `${baseDir}/rules/sdd-leader.md`;
  const file = readProjectFile(ctx, rulePath);
  if (!file.exists) {
    return;
  }

  scanForbiddenReferences(ctx, rulePath, file.content, false);
  scanNonEnglishContent(ctx, rulePath, file.content, { ignoreFences: true });

  const parsed = parseYamlFrontmatter(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid YAML frontmatter in Antigravity/.agents rule: ${parsed.error.message}`,
      filePath: rulePath,
      line: parsed.error.line,
    });
    return;
  }

  if (parsed.data.trigger !== "always_on") {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `Antigravity/.agents rule "${rulePath}" must set "trigger: always_on".`,
      filePath: rulePath,
    });
  }

  if (!isNonEmptyString(parsed.data.description)) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `Antigravity/.agents rule "${rulePath}" must define a non-empty "description".`,
      filePath: rulePath,
    });
  }

  validateLeaderRuleBody(ctx, rulePath, parsed.body, "Antigravity/.agents");
}

function validateAgentFile(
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
      message: `Invalid YAML frontmatter in Antigravity agent: ${parsed.error.message}`,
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
      message: `Antigravity agent frontmatter "name" must equal "${agent}".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.description)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Antigravity agent "${agent}" must define a non-empty "description".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.model)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Antigravity agent "${agent}" must define a non-empty "model".`,
      filePath: relativePath,
    });
  }

  if (typeof data.mainAgent !== "boolean") {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Antigravity agent "${agent}" must define boolean "mainAgent".`,
      filePath: relativePath,
    });
  } else if (agent === "leader" && data.mainAgent !== true) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `Antigravity "leader" must set "mainAgent: true".`,
      filePath: relativePath,
    });
  } else if (agent !== "leader" && data.mainAgent !== false) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `Antigravity "${agent}" must set "mainAgent: false" so "leader" is the sole default mainAgent.`,
      filePath: relativePath,
    });
  }

  if (data.subagent !== true) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Antigravity agent "${agent}" must set "subagent: true".`,
      filePath: relativePath,
    });
  }

  if (!isStringArray(data.tools) || data.tools.length === 0) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Antigravity agent "${agent}" must define a non-empty "tools" list.`,
      filePath: relativePath,
    });
  } else {
    const toolSet = new Set(data.tools);
    if (agent === "leader" && !toolSet.has("invoke_subagent")) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `Antigravity "leader" must include "invoke_subagent" in tools.`,
        filePath: relativePath,
      });
    }
    if (agent !== "leader" && toolSet.has("invoke_subagent")) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `Antigravity "${agent}" must not include "invoke_subagent" in tools.`,
        filePath: relativePath,
      });
    }
    if (agent === "spec_author" && toolSet.has("run_command")) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `Antigravity "spec_author" must not include "run_command" in tools.`,
        filePath: relativePath,
      });
    }
    if (
      (agent === "reviewer" || agent === "commiter") &&
      toolSet.has("replace_file_content")
    ) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `Antigravity "${agent}" must not include "replace_file_content" in tools.`,
        filePath: relativePath,
      });
    }
  }

  return buildAgentSignature(ctx, "agents", agent, relativePath, body);
}

export function validateAgentsPlatform(
  ctx: ValidationContext,
): readonly ParsedAgentSignature[] {
  const baseDir = platformBaseDir(ctx, "agents");
  const agentsDir = `${baseDir}/agents`;

  validateLeaderRule(ctx, baseDir);
  validateDirectoryMembership(
    ctx,
    agentsDir,
    SDD_AGENTS.map((agent) => `${agent}.md`),
  );

  const signatures: ParsedAgentSignature[] = [];
  for (const agent of SDD_AGENTS) {
    const signature = validateAgentFile(ctx, agentsDir, agent);
    if (signature !== null) {
      signatures.push(signature);
    }
  }
  return signatures;
}
