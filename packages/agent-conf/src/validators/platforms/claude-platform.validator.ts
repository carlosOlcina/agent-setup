import { LEADER_CLAUDE_SUBAGENTS, SDD_AGENTS } from "../../constants.js";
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
  platformBaseDir,
  scanForbiddenReferences,
  validateDirectoryMembership,
  type ParsedAgentSignature,
} from "./shared.js";

function splitClaudeToolList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw !== "string") {
    return [];
  }

  const entries: string[] = [];
  let current = "";
  let depth = 0;

  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];
    if (char === "(") {
      depth += 1;
      current += char;
    } else if (char === ")") {
      depth = Math.max(0, depth - 1);
      current += char;
    } else if (char === "," && depth === 0) {
      const trimmed = current.trim();
      if (trimmed.length > 0) {
        entries.push(trimmed);
      }
      current = "";
    } else {
      current += char ?? "";
    }
  }

  const tail = current.trim();
  if (tail.length > 0) {
    entries.push(tail);
  }
  return entries;
}

function hasAgentToolReference(tools: readonly string[]): boolean {
  return tools.some((tool) => tool === "Agent" || /^Agent\(.+\)$/.test(tool));
}

function validateClaudeSettings(ctx: ValidationContext, baseDir: string): void {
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
      message: `Invalid JSON in Claude Code settings: ${parsed.error.message}`,
      filePath: settingsPath,
      line: parsed.error.line,
    });
    return;
  }

  if (parsed.data.agent !== "leader") {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `Claude Code settings "${settingsPath}" must configure default agent with "agent": "leader".`,
      filePath: settingsPath,
    });
  }
}

function validateClaudeEntryFile(ctx: ValidationContext): void {
  const entryPath = "CLAUDE.md";
  const file = readProjectFile(ctx, entryPath);
  if (!file.exists) {
    return;
  }

  const trimmed = file.content.trim();
  if (!trimmed.startsWith("@AGENTS.md")) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `"CLAUDE.md" must begin with "@AGENTS.md" to import core SDD instructions.`,
      filePath: entryPath,
    });
  }

  if (!/\bleader\b/i.test(trimmed)) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `"CLAUDE.md" must document "leader" as the default Claude Code agent.`,
      filePath: entryPath,
    });
  }
}

function validateClaudeAgentFile(
  ctx: ValidationContext,
  claudeAgentsDir: string,
  agent: SddAgentName,
): ParsedAgentSignature | null {
  const relativePath = `${claudeAgentsDir}/${agent}.md`;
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
      message: `Invalid YAML frontmatter in Claude Code agent: ${parsed.error.message}`,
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
      message: `Claude Code agent frontmatter "name" must equal "${agent}".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.description)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Claude Code agent "${agent}" must define a non-empty "description".`,
      filePath: relativePath,
    });
  }

  if (!isNonEmptyString(data.model)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Claude Code agent "${agent}" must define a non-empty "model".`,
      filePath: relativePath,
    });
  }

  const tools = splitClaudeToolList(data.tools);
  const disallowedTools = splitClaudeToolList(data.disallowedTools);

  if (tools.length === 0 && disallowedTools.length === 0) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Claude Code agent "${agent}" must declare "tools" or "disallowedTools".`,
      filePath: relativePath,
    });
  }

  if (agent === "leader") {
    const agentTool = tools.find((tool) => /^Agent\(.+\)$/.test(tool));
    if (agentTool === undefined) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `Claude Code "leader" must declare Agent(spec_author, implementer, reviewer, commiter) in tools.`,
        filePath: relativePath,
      });
    } else {
      const inner = agentTool.slice("Agent(".length, -1);
      const declaredSubagents = inner
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      const expectedSet = new Set<string>(LEADER_CLAUDE_SUBAGENTS);
      const declaredSet = new Set(declaredSubagents);
      const exactMatch =
        declaredSubagents.length === expectedSet.size &&
        declaredSet.size === expectedSet.size &&
        [...expectedSet].every((subagent) => declaredSet.has(subagent));

      if (!exactMatch) {
        ctx.issues.push({
          code: "AGENT_ROLE_TOOL_VIOLATION",
          severity: "error",
          message: `Claude Code "leader" Agent(...) tool must allow exclusively (${LEADER_CLAUDE_SUBAGENTS.join(", ")}).`,
          filePath: relativePath,
        });
      }
    }
  } else if (hasAgentToolReference(tools)) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `Claude Code "${agent}" must not include "Agent" in tools.`,
      filePath: relativePath,
    });
  }

  if (agent === "implementer" && !disallowedTools.includes("Agent")) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `Claude Code "implementer" must include "Agent" in disallowedTools.`,
      filePath: relativePath,
    });
  }

  if (agent === "spec_author" && tools.includes("Bash")) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `Claude Code "spec_author" must not include "Bash" in tools.`,
      filePath: relativePath,
    });
  }

  if (
    (agent === "reviewer" || agent === "commiter") &&
    tools.includes("Edit")
  ) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `Claude Code "${agent}" must not include "Edit" in tools.`,
      filePath: relativePath,
    });
  }

  return buildAgentSignature(ctx, "claude", agent, relativePath, body);
}

export function validateClaudePlatform(
  ctx: ValidationContext,
): readonly ParsedAgentSignature[] {
  const baseDir = platformBaseDir(ctx, "claude");
  const agentsDir = `${baseDir}/agents`;

  validateClaudeSettings(ctx, baseDir);
  validateClaudeEntryFile(ctx);
  validateDirectoryMembership(
    ctx,
    agentsDir,
    SDD_AGENTS.map((agent) => `${agent}.md`),
  );

  const signatures: ParsedAgentSignature[] = [];
  for (const agent of SDD_AGENTS) {
    const signature = validateClaudeAgentFile(ctx, agentsDir, agent);
    if (signature !== null) {
      signatures.push(signature);
    }
  }
  return signatures;
}
