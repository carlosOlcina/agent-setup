import { SDD_AGENTS } from "../../constants.js";
import { parseYamlFrontmatter } from "../../parsers/frontmatter.js";
import { parseJsonObject } from "../../parsers/json.js";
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
  isStringArray,
  platformBaseDir,
  scanForbiddenReferences,
  validateDirectoryMembership,
  validateLeaderRuleBody,
  type ParsedAgentSignature,
} from "./shared.js";

function validateGeminiSettings(ctx: ValidationContext, baseDir: string): void {
  const settingsPath = `${baseDir}/settings.json`;
  const file = readProjectFile(ctx, settingsPath);
  if (!file.exists) {
    return;
  }

  scanForbiddenReferences(ctx, settingsPath, file.content, false);
  scanNonEnglishContent(ctx, settingsPath, file.content, {
    ignoreFences: false,
  });

  const parsed = parseJsonObject(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid JSON in Gemini CLI settings: ${parsed.error.message}`,
      filePath: settingsPath,
      line: parsed.error.line,
    });
    return;
  }

  const contextObj = parsed.data.context;
  const fileNames =
    isPlainRecord(contextObj) && Array.isArray(contextObj.fileName)
      ? contextObj.fileName.filter(
          (entry): entry is string => typeof entry === "string",
        )
      : [];

  if (!fileNames.includes("GEMINI.md") || !fileNames.includes("AGENTS.md")) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `Gemini CLI settings "${settingsPath}" must configure context.fileName to include both "GEMINI.md" and "AGENTS.md".`,
      filePath: settingsPath,
    });
  }
}

function validateGeminiEntryFile(ctx: ValidationContext): void {
  const entryPath = "GEMINI.md";
  const file = readProjectFile(ctx, entryPath);
  if (!file.exists) {
    return;
  }

  validateLeaderRuleBody(ctx, entryPath, file.content, "Gemini CLI");
}

function validateGeminiAgentFile(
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
      message: `Invalid YAML frontmatter in Gemini CLI agent: ${parsed.error.message}`,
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
      message: `Gemini CLI agent frontmatter "name" must equal "${agent}".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.description)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Gemini CLI agent "${agent}" must define a non-empty "description".`,
      filePath: relativePath,
    });
  }

  if (data.kind !== "local") {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Gemini CLI agent "${agent}" must set "kind: local".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.model)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Gemini CLI agent "${agent}" must define a non-empty "model".`,
      filePath: relativePath,
    });
  }

  if (!isStringArray(data.tools) || data.tools.length === 0) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Gemini CLI agent "${agent}" must define a non-empty "tools" list.`,
      filePath: relativePath,
    });
  } else {
    const toolSet = new Set(data.tools);
    if (agent === "spec_author" && toolSet.has("run_shell_command")) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `Gemini CLI "spec_author" must not include "run_shell_command" in tools.`,
        filePath: relativePath,
      });
    }
    if (
      (agent === "reviewer" || agent === "commiter") &&
      toolSet.has("replace")
    ) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `Gemini CLI "${agent}" must not include "replace" in tools.`,
        filePath: relativePath,
      });
    }
  }

  return buildAgentSignature(ctx, "gemini", agent, relativePath, body);
}

export function validateGeminiPlatform(
  ctx: ValidationContext,
): readonly ParsedAgentSignature[] {
  const baseDir = platformBaseDir(ctx, "gemini");
  const agentsDir = `${baseDir}/agents`;

  validateGeminiSettings(ctx, baseDir);
  validateGeminiEntryFile(ctx);
  validateDirectoryMembership(
    ctx,
    agentsDir,
    SDD_AGENTS.map((agent) => `${agent}.md`),
  );

  const signatures: ParsedAgentSignature[] = [];
  for (const agent of SDD_AGENTS) {
    const signature = validateGeminiAgentFile(ctx, agentsDir, agent);
    if (signature !== null) {
      signatures.push(signature);
    }
  }
  return signatures;
}
