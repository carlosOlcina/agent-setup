import { ConfigConflictError } from "../../errors/index.js";
import type {
  AgentPlatform,
  PlatformPreparedContent,
  SddAgentName,
} from "../../interfaces/index.js";
import {
  parseFrontmatterDocument,
  parseTomlDocument,
} from "../../validator/parsers.js";
import {
  extractManagedBlocks,
  preserveManagedBlocks,
} from "../managed-blocks.js";

const AGENT_H1_PREFIXES: Readonly<Record<SddAgentName, string>> = {
  leader: "# Leader Agent",
  spec_author: "# Spec Author Agent",
  implementer: "# Implementer Agent",
  reviewer: "# Reviewer Agent",
  commiter: "# Commiter Agent",
};

const AGENT_OUTPUT_CONTRACTS: Readonly<
  Record<SddAgentName, readonly string[]>
> = {
  leader: [
    "spec_ready -> specs/<name>/",
    "done -> progress/impl_<name>.md",
    "APPROVED -> progress/review_<name>.md",
    "CHANGES_REQUESTED -> progress/review_<name>.md",
    "pr -> progress/pr_<name>.md",
  ],
  spec_author: [
    "spec_ready -> specs/<name>/",
    "blocked -> progress/spec_<name>.md",
  ],
  implementer: [
    "done -> progress/impl_<name>.md",
    "blocked -> progress/impl_<name>.md",
  ],
  reviewer: [
    "APPROVED -> progress/review_<name>.md",
    "CHANGES_REQUESTED -> progress/review_<name>.md",
  ],
  commiter: ["pr -> progress/pr_<name>.md", "blocked -> progress/pr_<name>.md"],
};

function normalizeEndings(content: string): string {
  return content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function hasSddAgentMarkers(agent: SddAgentName, body: string): boolean {
  const normalized = normalizeEndings(body);
  const h1Prefix = AGENT_H1_PREFIXES[agent];
  const hasCanonicalH1 = normalized
    .split("\n")
    .some((line) => line.trim().startsWith(h1Prefix));
  if (!hasCanonicalH1) {
    return false;
  }

  return AGENT_OUTPUT_CONTRACTS[agent].some((contract) =>
    normalized.includes(contract),
  );
}

function insertManagedBlocksAfterFrontmatter(
  existingContent: string,
  templateContent: string,
): string {
  const normalizedTemplate = normalizeEndings(templateContent);
  const lines = normalizedTemplate.split("\n");
  if (lines[0]?.trim() !== "---") {
    return preserveManagedBlocks(existingContent, templateContent);
  }

  let closingIdx = -1;
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index]?.trim() === "---") {
      closingIdx = index;
      break;
    }
  }
  if (closingIdx === -1) {
    return preserveManagedBlocks(existingContent, templateContent);
  }

  const frontmatterSection = lines.slice(0, closingIdx + 1).join("\n");
  const templateBody = lines
    .slice(closingIdx + 1)
    .join("\n")
    .replace(/^\n+/, "");
  const mergedBody = preserveManagedBlocks(existingContent, templateBody);
  return `${frontmatterSection}\n\n${mergedBody}`;
}

export function mergeCollidingSddAgent(options: {
  readonly platform: AgentPlatform;
  readonly agent: SddAgentName;
  readonly filePath: string;
  readonly templateContent: string;
  readonly existingContent: string;
}): PlatformPreparedContent {
  const isToml = options.filePath.endsWith(".toml");

  if (isToml) {
    const parsed = parseTomlDocument(options.existingContent);
    if (!parsed.ok) {
      throw new ConfigConflictError([
        {
          kind: "malformed_config",
          filePath: options.filePath,
          platform: options.platform,
          line: parsed.error.line,
          message: `Malformed TOML in "${options.filePath}": ${parsed.error.message}`,
        },
      ]);
    }
    const existingName = parsed.data.name;
    if (existingName !== undefined && existingName !== options.agent) {
      throw new ConfigConflictError([
        {
          kind: "agent_collision",
          filePath: options.filePath,
          platform: options.platform,
          keyOrSymbol: options.agent,
          message: `Existing Codex agent "${options.filePath}" declares name="${String(existingName)}" instead of "${options.agent}".`,
        },
      ]);
    }
    const instructions =
      typeof parsed.data.developer_instructions === "string"
        ? parsed.data.developer_instructions
        : "";
    if (!hasSddAgentMarkers(options.agent, instructions)) {
      throw new ConfigConflictError([
        {
          kind: "agent_collision",
          filePath: options.filePath,
          platform: options.platform,
          keyOrSymbol: options.agent,
          message: `Existing Codex agent "${options.filePath}" collides with SDD agent "${options.agent}" and contains non-SDD instructions.`,
        },
      ]);
    }
    return {
      content:
        normalizeEndings(options.existingContent) ===
        normalizeEndings(options.templateContent)
          ? options.existingContent
          : options.templateContent,
      preservesManagedBlocks: false,
    };
  }

  const parsed = parseFrontmatterDocument(options.existingContent);
  if (!parsed.ok) {
    throw new ConfigConflictError([
      {
        kind: "malformed_config",
        filePath: options.filePath,
        platform: options.platform,
        line: parsed.error.line,
        message: `Malformed YAML frontmatter in "${options.filePath}": ${parsed.error.message}`,
      },
    ]);
  }

  const { data, body } = parsed.data;
  if (
    Object.prototype.hasOwnProperty.call(data, "name") &&
    data.name !== options.agent
  ) {
    throw new ConfigConflictError([
      {
        kind: "agent_collision",
        filePath: options.filePath,
        platform: options.platform,
        keyOrSymbol: options.agent,
        message: `Existing agent file "${options.filePath}" declares name="${String(data.name)}" instead of "${options.agent}".`,
      },
    ]);
  }

  if (!hasSddAgentMarkers(options.agent, body)) {
    throw new ConfigConflictError([
      {
        kind: "agent_collision",
        filePath: options.filePath,
        platform: options.platform,
        keyOrSymbol: options.agent,
        message: `Existing agent file "${options.filePath}" collides with SDD agent "${options.agent}" and contains non-SDD instructions.`,
      },
    ]);
  }

  if (
    normalizeEndings(options.existingContent) ===
    normalizeEndings(options.templateContent)
  ) {
    return {
      content: options.existingContent,
      preservesManagedBlocks: false,
    };
  }

  if (extractManagedBlocks(options.existingContent).length > 0) {
    return {
      content: insertManagedBlocksAfterFrontmatter(
        options.existingContent,
        options.templateContent,
      ),
      preservesManagedBlocks: true,
    };
  }

  return {
    content: options.templateContent,
    preservesManagedBlocks: false,
  };
}
