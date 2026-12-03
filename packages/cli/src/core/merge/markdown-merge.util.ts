import type {
  AgentPlatform,
  PlatformPreparedContent,
} from "../../interfaces/index.js";
import {
  extractManagedBlocks,
  preserveManagedBlocks,
} from "../managed-blocks.js";
import { mergeFrontmatterMarkdownRule } from "./frontmatter-merge.util.js";

const SPECIALISTS = [
  "spec_author",
  "implementer",
  "reviewer",
  "commiter",
] as const;

function normalizeEndings(content: string): string {
  return content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function hasLeaderRuleMarkers(
  body: string,
  requireAgentsMdRef = true,
  extraMarker?: RegExp,
): boolean {
  if (requireAgentsMdRef && !/\bAGENTS\.md\b/.test(body)) {
    return false;
  }
  if (!/\bleader\b/i.test(body)) {
    return false;
  }
  if (!SPECIALISTS.every((agent) => new RegExp(`\\b${agent}\\b`).test(body))) {
    return false;
  }
  return extraMarker === undefined || extraMarker.test(body);
}

function mergePlainMarkdownBody(
  templateBody: string,
  existingBody: string,
  markerCheck: (strippedExisting: string) => boolean,
): PlatformPreparedContent {
  const normalizedExisting = normalizeEndings(existingBody);
  const extracted = extractManagedBlocks(normalizedExisting);
  const preservesManagedBlocks = extracted.length > 0;
  let remainder = normalizedExisting;
  for (const block of extracted) {
    remainder = remainder.replace(block.raw, "");
  }
  remainder = remainder.replace(/^(?:\s*\n?---\s*\n)+/, "").trim();

  if (markerCheck(remainder)) {
    return {
      content: normalizedExisting.endsWith("\n")
        ? normalizedExisting
        : `${normalizedExisting}\n`,
      preservesManagedBlocks,
    };
  }

  const baseBody = normalizeEndings(templateBody).trimEnd();
  const withBlocks = preservesManagedBlocks
    ? preserveManagedBlocks(normalizedExisting, `${baseBody}\n`).trimEnd()
    : baseBody;
  const combined =
    remainder.length > 0
      ? `${withBlocks}\n\n---\n\n${remainder}\n`
      : `${withBlocks}\n`;

  return { content: combined, preservesManagedBlocks };
}

function mergeClaudeEntryMarkdown(
  templateContent: string,
  existingContent: string,
): PlatformPreparedContent {
  const normalizedExisting = normalizeEndings(existingContent);
  const extracted = extractManagedBlocks(normalizedExisting);
  const preservesManagedBlocks = extracted.length > 0;

  if (
    normalizedExisting.trimStart().startsWith("@AGENTS.md") &&
    /## Claude Code/m.test(normalizedExisting) &&
    /\bleader\b/i.test(normalizedExisting)
  ) {
    return {
      content: normalizedExisting.endsWith("\n")
        ? normalizedExisting
        : `${normalizedExisting}\n`,
      preservesManagedBlocks,
    };
  }

  let remainder = normalizedExisting;
  for (const block of extracted) {
    remainder = remainder.replace(block.raw, "");
  }
  remainder = remainder
    .replace(/^\s*@AGENTS\.md\b[^\n]*(?:\n+|$)/, "")
    .replace(/^(?:\s*\n?---\s*\n)+/, "")
    .trim();

  const templateBody = normalizeEndings(templateContent)
    .replace(/^\s*@AGENTS\.md\b[^\n]*\n+/, "")
    .trimEnd();
  const blocksSection = extracted.map((b) => b.raw).join("\n\n");
  const sections = ["@AGENTS.md"];
  if (blocksSection.length > 0) sections.push(blocksSection);
  sections.push(templateBody);
  if (remainder.length > 0) sections.push(`---\n\n${remainder}`);

  return {
    content: `${sections.join("\n\n")}\n`,
    preservesManagedBlocks,
  };
}

export function mergeMarkdownEntryOrRule(options: {
  readonly filePath: string;
  readonly platform?: AgentPlatform;
  readonly templateContent: string;
  readonly existingContent: string;
}): PlatformPreparedContent {
  if (options.filePath === "CLAUDE.md") {
    return mergeClaudeEntryMarkdown(
      options.templateContent,
      options.existingContent,
    );
  }
  if (options.filePath === ".agents/rules/sdd-leader.md") {
    return mergeFrontmatterMarkdownRule({
      filePath: options.filePath,
      platform: "agents",
      templateContent: options.templateContent,
      existingContent: options.existingContent,
      requiredBooleanKey: { key: "trigger", expected: "always_on" },
      mergeBody: (tplBody, exBody) =>
        mergePlainMarkdownBody(tplBody, exBody, (b) => hasLeaderRuleMarkers(b)),
    });
  }
  if (options.filePath === ".cursor/rules/sdd-leader.mdc") {
    return mergeFrontmatterMarkdownRule({
      filePath: options.filePath,
      platform: "cursor",
      templateContent: options.templateContent,
      existingContent: options.existingContent,
      requiredBooleanKey: { key: "alwaysApply", expected: true },
      mergeBody: (tplBody, exBody) =>
        mergePlainMarkdownBody(tplBody, exBody, (b) => hasLeaderRuleMarkers(b)),
    });
  }
  if (options.filePath === "AGENTS.md") {
    return mergePlainMarkdownBody(
      options.templateContent,
      options.existingContent,
      (body) =>
        hasLeaderRuleMarkers(
          body,
          false,
          /(?=[\s\S]*# Harness Engineering)(?=[\s\S]*(?:\bdefault\b[^\n]{0,80}\bleader\b|\bleader\b[^\n]{0,80}\bdefault\b))/i,
        ),
    );
  }
  return mergePlainMarkdownBody(
    options.templateContent,
    options.existingContent,
    (body) => hasLeaderRuleMarkers(body),
  );
}
