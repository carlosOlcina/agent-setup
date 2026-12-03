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

function validateCopilotInstructions(
  ctx: ValidationContext,
  baseDir: string,
): void {
  const instructionsPath = `${baseDir}/copilot-instructions.md`;
  const file = readProjectFile(ctx, instructionsPath);
  if (!file.exists) {
    return;
  }

  scanForbiddenReferences(ctx, instructionsPath, file.content, false);
  scanNonEnglishContent(ctx, instructionsPath, file.content, {
    ignoreFences: true,
  });
  validateLeaderRuleBody(ctx, instructionsPath, file.content, "GitHub Copilot");
}

function validateCopilotAgentFile(
  ctx: ValidationContext,
  agentsDir: string,
  agent: SddAgentName,
): ParsedAgentSignature | null {
  const relativePath = `${agentsDir}/${agent}.agent.md`;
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
      message: `Invalid YAML frontmatter in GitHub Copilot agent: ${parsed.error.message}`,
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
      message: `GitHub Copilot agent frontmatter "name" must equal "${agent}".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.description)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `GitHub Copilot agent "${agent}" must define a non-empty "description".`,
      filePath: relativePath,
    });
  }

  if (data["user-invocable"] !== true) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `GitHub Copilot agent "${agent}" must set "user-invocable: true".`,
      filePath: relativePath,
    });
  }

  if (data["disable-model-invocation"] !== false) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `GitHub Copilot agent "${agent}" must set "disable-model-invocation: false".`,
      filePath: relativePath,
    });
  }

  if (!isStringArray(data.tools) || data.tools.length === 0) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `GitHub Copilot agent "${agent}" must define a non-empty "tools" list.`,
      filePath: relativePath,
    });
  } else {
    const toolSet = new Set(data.tools);
    if (agent === "leader" && !toolSet.has("agent")) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `GitHub Copilot "leader" must include "agent" in tools.`,
        filePath: relativePath,
      });
    }
    if (agent !== "leader" && toolSet.has("agent")) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `GitHub Copilot "${agent}" must not include "agent" in tools.`,
        filePath: relativePath,
      });
    }
    if (agent === "spec_author" && toolSet.has("execute")) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `GitHub Copilot "spec_author" must not include "execute" in tools.`,
        filePath: relativePath,
      });
    }
    if ((agent === "reviewer" || agent === "commiter") && toolSet.has("edit")) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `GitHub Copilot "${agent}" must not include "edit" in tools.`,
        filePath: relativePath,
      });
    }
  }

  return buildAgentSignature(ctx, "github", agent, relativePath, body);
}

export function validateGithubPlatform(
  ctx: ValidationContext,
): readonly ParsedAgentSignature[] {
  const baseDir = platformBaseDir(ctx, "github");
  const agentsDir = `${baseDir}/agents`;

  validateCopilotInstructions(ctx, baseDir);
  validateDirectoryMembership(
    ctx,
    agentsDir,
    SDD_AGENTS.map((agent) => `${agent}.agent.md`),
  );

  const signatures: ParsedAgentSignature[] = [];
  for (const agent of SDD_AGENTS) {
    const signature = validateCopilotAgentFile(ctx, agentsDir, agent);
    if (signature !== null) {
      signatures.push(signature);
    }
  }
  return signatures;
}
