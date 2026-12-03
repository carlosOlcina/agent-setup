import fs from "node:fs";
import path from "node:path";
import {
  FORBIDDEN_AGENT_REFERENCE_PATTERNS,
  LEADER_SPECIALIST_AGENTS,
  REQUIRED_OUTPUT_CONTRACTS,
} from "../../constants.js";
import type {
  FrontmatterObject,
  FrontmatterValue,
} from "../../parsers/frontmatter.js";
import {
  computeManagedBlockLineSet,
  extractMarkdownHeadings,
  extractOutputContracts,
  normalizeLineEndings,
} from "../../parsers/markdown.js";
import type { AgentPlatform, SddAgentName } from "../../types.js";
import {
  isExistingDirectory,
  readProjectFile,
  type ValidationContext,
} from "../structure.validator.js";

export interface ParsedAgentSignature {
  readonly platform: AgentPlatform;
  readonly agent: SddAgentName;
  readonly filePath: string;
  readonly h1: string;
  readonly h2List: readonly string[];
  readonly outputContracts: readonly string[];
}

export type PlatformValidatorFn = (
  ctx: ValidationContext,
) => readonly ParsedAgentSignature[];

export function isPlainRecord(
  value: unknown,
): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isStringArray(
  value: FrontmatterValue | undefined,
): value is readonly string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

export function isFrontmatterObjectArray(
  value: FrontmatterValue | undefined,
): value is readonly FrontmatterObject[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "object" && item !== null && !Array.isArray(item),
    )
  );
}

export function platformBaseDir(
  ctx: ValidationContext,
  platform: AgentPlatform,
): string {
  return ctx.mode === "template" ? platform : `.${platform}`;
}

export function scanForbiddenReferences(
  ctx: ValidationContext,
  relativePath: string,
  content: string,
  ignoreManagedBlocks: boolean,
): void {
  const lines = normalizeLineEndings(content).split("\n");
  const skippedLines = ignoreManagedBlocks
    ? computeManagedBlockLineSet(lines)
    : new Set<number>();

  for (let index = 0; index < lines.length; index += 1) {
    if (skippedLines.has(index)) {
      continue;
    }
    const line = lines[index] ?? "";
    for (const rule of FORBIDDEN_AGENT_REFERENCE_PATTERNS) {
      if (rule.pattern.test(line)) {
        ctx.issues.push({
          code: "AGENT_FORBIDDEN_REFERENCE",
          severity: "error",
          message: `Forbidden skill or excluded agent reference "${rule.label}" found.`,
          filePath: relativePath,
          line: index + 1,
        });
      }
    }
  }
}

const EXCLUDED_AGENT_FILE_PATTERN = /^(?:secure-auditer|skill-generator)\b/i;

export function validateDirectoryMembership(
  ctx: ValidationContext,
  relativeDir: string,
  expectedFileNames: readonly string[],
): void {
  const absoluteDir = path.join(ctx.rootDir, relativeDir);
  if (!isExistingDirectory(absoluteDir)) {
    return;
  }

  const expectedSet = new Set<string>(expectedFileNames);
  const allowCustomAgents =
    ctx.mode === "project" && ctx.canonicalTemplateRoot === undefined;

  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(absoluteDir, { withFileTypes: true });
  } catch {
    return;
  }

  const foundFileNames = new Set<string>();
  for (const entry of entries) {
    const entryRel = `${relativeDir}/${entry.name}`;
    if (!entry.isFile()) {
      ctx.issues.push({
        code: "AGENT_UNEXPECTED_FILE",
        severity: "error",
        message: `Unexpected non-file entry "${entry.name}" in "${relativeDir}"; subdirectories are not permitted.`,
        filePath: entryRel,
      });
      continue;
    }

    if (expectedSet.has(entry.name)) {
      foundFileNames.add(entry.name);
      continue;
    }

    if (!allowCustomAgents || EXCLUDED_AGENT_FILE_PATTERN.test(entry.name)) {
      ctx.issues.push({
        code: "AGENT_UNEXPECTED_FILE",
        severity: "error",
        message: `Unexpected entry "${entry.name}" in "${relativeDir}"; only the 5 pure SDD agents are permitted.`,
        filePath: entryRel,
      });
      continue;
    }

    const customFile = readProjectFile(ctx, entryRel);
    if (customFile.exists) {
      scanForbiddenReferences(ctx, entryRel, customFile.content, false);
    }
  }

  for (const expectedName of expectedSet) {
    if (!foundFileNames.has(expectedName)) {
      ctx.issues.push({
        code: "AGENT_MISSING_FILE",
        severity: "error",
        message: `Missing required SDD agent configuration "${expectedName}" in "${relativeDir}".`,
        filePath: `${relativeDir}/${expectedName}`,
      });
    }
  }
}

export function buildAgentSignature(
  ctx: ValidationContext,
  platform: AgentPlatform,
  agent: SddAgentName,
  filePath: string,
  markdownBody: string,
): ParsedAgentSignature {
  const headings = extractMarkdownHeadings(markdownBody);
  const firstH1 = headings.find((heading) => heading.level === 1);
  if (firstH1 === undefined) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `Agent "${agent}" (${platform}) must contain a level-1 '# ' heading.`,
      filePath,
    });
  }

  const h2List = headings
    .filter((heading) => heading.level === 2)
    .map((heading) => heading.text);

  const outputContracts = extractOutputContracts(markdownBody);
  const requiredContracts = REQUIRED_OUTPUT_CONTRACTS[agent];
  for (const required of requiredContracts) {
    if (!outputContracts.includes(required)) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `Agent "${agent}" (${platform}) is missing required output contract "${required}".`,
        filePath,
      });
    }
  }

  return {
    platform,
    agent,
    filePath,
    h1: firstH1?.text ?? "",
    h2List,
    outputContracts,
  };
}

export function validateLeaderRuleBody(
  ctx: ValidationContext,
  filePath: string,
  body: string,
  platformLabel: string,
): void {
  const trimmed = body.trim();
  if (trimmed.length === 0) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `${platformLabel} default leader instruction "${filePath}" must have a non-empty body.`,
      filePath,
    });
    return;
  }

  if (!/\bAGENTS\.md\b/.test(trimmed)) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `${platformLabel} default leader instruction "${filePath}" must reference "AGENTS.md".`,
      filePath,
    });
  }

  if (!/\bleader\b/i.test(trimmed)) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `${platformLabel} default leader instruction "${filePath}" must designate "leader" as the default orchestrator.`,
      filePath,
    });
  }

  for (const specialist of LEADER_SPECIALIST_AGENTS) {
    const pattern = new RegExp(`\\b${specialist}\\b`);
    if (!pattern.test(trimmed)) {
      ctx.issues.push({
        code: "AGENT_DEFAULT_MISCONFIGURED",
        severity: "error",
        message: `${platformLabel} default leader instruction "${filePath}" must reference specialist subagent "${specialist}".`,
        filePath,
      });
    }
  }
}
