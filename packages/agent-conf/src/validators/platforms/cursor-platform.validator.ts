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
  platformBaseDir,
  scanForbiddenReferences,
  validateDirectoryMembership,
  validateLeaderRuleBody,
  type ParsedAgentSignature,
} from "./shared.js";

function validateCursorLeaderRule(
  ctx: ValidationContext,
  baseDir: string,
): void {
  const rulePath = `${baseDir}/rules/sdd-leader.mdc`;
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
      message: `Invalid YAML frontmatter in Cursor rule: ${parsed.error.message}`,
      filePath: rulePath,
      line: parsed.error.line,
    });
    return;
  }

  if (parsed.data.alwaysApply !== true) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `Cursor rule "${rulePath}" must set "alwaysApply: true".`,
      filePath: rulePath,
    });
  }

  if (!isNonEmptyString(parsed.data.description)) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `Cursor rule "${rulePath}" must define a non-empty "description".`,
      filePath: rulePath,
    });
  }

  validateLeaderRuleBody(ctx, rulePath, parsed.body, "Cursor");
}

function validateCursorAgentFile(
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
      message: `Invalid YAML frontmatter in Cursor agent: ${parsed.error.message}`,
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
      message: `Cursor agent frontmatter "name" must equal "${agent}".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.description)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Cursor agent "${agent}" must define a non-empty "description".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.model)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Cursor agent "${agent}" must define a non-empty "model".`,
      filePath: relativePath,
    });
  }

  if (data.readonly === true) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `Cursor agent "${agent}" must not set "readonly: true" because every SDD agent writes specs, code, or progress/*.md reports.`,
      filePath: relativePath,
    });
  }

  return buildAgentSignature(ctx, "cursor", agent, relativePath, body);
}

export function validateCursorPlatform(
  ctx: ValidationContext,
): readonly ParsedAgentSignature[] {
  const baseDir = platformBaseDir(ctx, "cursor");
  const agentsDir = `${baseDir}/agents`;

  validateCursorLeaderRule(ctx, baseDir);
  validateDirectoryMembership(
    ctx,
    agentsDir,
    SDD_AGENTS.map((agent) => `${agent}.md`),
  );

  const signatures: ParsedAgentSignature[] = [];
  for (const agent of SDD_AGENTS) {
    const signature = validateCursorAgentFile(ctx, agentsDir, agent);
    if (signature !== null) {
      signatures.push(signature);
    }
  }
  return signatures;
}
