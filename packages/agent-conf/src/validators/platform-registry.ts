import fs from "node:fs";
import path from "node:path";
import {
  AGENT_PLATFORMS,
  PLATFORM_ENTRY_FILES,
  SDD_AGENTS,
} from "../constants.js";
import type { AgentPlatform, ValidationMode } from "../types.js";

export interface CanonicalSyncPair {
  readonly projectRel: string;
  readonly templateRel: string;
}

export interface PlatformDescriptor {
  readonly id: AgentPlatform;
  readonly templateDir: string;
  readonly projectDir: string;
  readonly rootEntryFile?: string;
  readonly isDetectedInProject: (rootDir: string) => boolean;
  readonly getRequiredDirs: (mode: ValidationMode) => readonly string[];
  readonly getRequiredFiles: (mode: ValidationMode) => readonly string[];
  readonly getRequiredPaths: (mode: ValidationMode) => readonly string[];
  readonly getCanonicalSyncPairs: () => readonly CanonicalSyncPair[];
}

export interface PlatformResolutionInput {
  readonly rootDir: string;
  readonly mode: ValidationMode;
  readonly canonicalTemplateRoot?: string;
  readonly requestedPlatforms?: readonly AgentPlatform[];
}

function hasDirectory(dirPath: string): boolean {
  try {
    return fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

function hasFile(filePath: string): boolean {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function baseDirFor(id: AgentPlatform, mode: ValidationMode): string {
  return mode === "template" ? id : `.${id}`;
}

function makeDescriptor(config: {
  readonly id: AgentPlatform;
  readonly rootEntryFile?: string;
  readonly detect?: (rootDir: string) => boolean;
  readonly requiredDirs: (dir: string) => readonly string[];
  readonly requiredFiles: (dir: string) => readonly string[];
  readonly syncPairs: () => readonly CanonicalSyncPair[];
}): PlatformDescriptor {
  const templateDir = config.id;
  const projectDir = `.${config.id}`;
  const getRequiredDirs = (mode: ValidationMode): readonly string[] =>
    config.requiredDirs(baseDirFor(config.id, mode));
  const getRequiredFiles = (mode: ValidationMode): readonly string[] => {
    const files = [...config.requiredFiles(baseDirFor(config.id, mode))];
    if (config.rootEntryFile !== undefined) {
      files.push(config.rootEntryFile);
    }
    return files;
  };

  return {
    id: config.id,
    templateDir,
    projectDir,
    rootEntryFile: config.rootEntryFile,
    isDetectedInProject:
      config.detect ??
      ((rootDir: string) => hasDirectory(path.join(rootDir, projectDir))),
    getRequiredDirs,
    getRequiredFiles,
    getRequiredPaths: (mode: ValidationMode) => [
      ...getRequiredDirs(mode),
      ...getRequiredFiles(mode),
    ],
    getCanonicalSyncPairs: config.syncPairs,
  };
}

export const PLATFORM_REGISTRY: Readonly<
  Record<AgentPlatform, PlatformDescriptor>
> = {
  agents: makeDescriptor({
    id: "agents",
    requiredDirs: (dir) => [`${dir}/agents`, `${dir}/rules`],
    requiredFiles: (dir) => [`${dir}/rules/sdd-leader.md`],
    syncPairs: () => [
      {
        projectRel: ".agents/rules/sdd-leader.md",
        templateRel: "agents/rules/sdd-leader.md",
      },
      ...SDD_AGENTS.map((agent) => ({
        projectRel: `.agents/agents/${agent}.md`,
        templateRel: `agents/agents/${agent}.md`,
      })),
    ],
  }),

  claude: makeDescriptor({
    id: "claude",
    rootEntryFile: PLATFORM_ENTRY_FILES.claude,
    requiredDirs: (dir) => [`${dir}/agents`],
    requiredFiles: (dir) => [`${dir}/settings.json`],
    syncPairs: () => [
      { projectRel: "CLAUDE.md", templateRel: "CLAUDE.md" },
      {
        projectRel: ".claude/settings.json",
        templateRel: "claude/settings.json",
      },
      ...SDD_AGENTS.map((agent) => ({
        projectRel: `.claude/agents/${agent}.md`,
        templateRel: `claude/agents/${agent}.md`,
      })),
    ],
  }),

  codex: makeDescriptor({
    id: "codex",
    requiredDirs: (dir) => [`${dir}/agents`],
    requiredFiles: (dir) => [`${dir}/config.toml`],
    syncPairs: () => [
      { projectRel: ".codex/config.toml", templateRel: "codex/config.toml" },
      ...SDD_AGENTS.map((agent) => ({
        projectRel: `.codex/agents/${agent}.toml`,
        templateRel: `codex/agents/${agent}.toml`,
      })),
    ],
  }),

  gemini: makeDescriptor({
    id: "gemini",
    rootEntryFile: PLATFORM_ENTRY_FILES.gemini,
    requiredDirs: (dir) => [`${dir}/agents`],
    requiredFiles: (dir) => [`${dir}/settings.json`],
    syncPairs: () => [
      { projectRel: "GEMINI.md", templateRel: "GEMINI.md" },
      {
        projectRel: ".gemini/settings.json",
        templateRel: "gemini/settings.json",
      },
      ...SDD_AGENTS.map((agent) => ({
        projectRel: `.gemini/agents/${agent}.md`,
        templateRel: `gemini/agents/${agent}.md`,
      })),
    ],
  }),

  opencode: makeDescriptor({
    id: "opencode",
    requiredDirs: (dir) => [`${dir}/agents`],
    requiredFiles: (dir) => [`${dir}/opencode.json`],
    syncPairs: () => [
      {
        projectRel: ".opencode/opencode.json",
        templateRel: "opencode/opencode.json",
      },
      ...SDD_AGENTS.map((agent) => ({
        projectRel: `.opencode/agents/${agent}.md`,
        templateRel: `opencode/agents/${agent}.md`,
      })),
    ],
  }),

  dsh: makeDescriptor({
    id: "dsh",
    requiredDirs: (dir) => [dir],
    requiredFiles: (dir) => [`${dir}/package.json`, `${dir}/cordis.patch.yml`],
    syncPairs: () => [
      { projectRel: ".dsh/package.json", templateRel: "dsh/package.json" },
      {
        projectRel: ".dsh/cordis.patch.yml",
        templateRel: "dsh/cordis.patch.yml",
      },
    ],
  }),

  junie: makeDescriptor({
    id: "junie",
    requiredDirs: (dir) => [`${dir}/agents`, `${dir}/rules`],
    requiredFiles: (dir) => [
      `${dir}/config.json`,
      `${dir}/rules/sdd-leader.md`,
    ],
    syncPairs: () => [
      { projectRel: ".junie/config.json", templateRel: "junie/config.json" },
      {
        projectRel: ".junie/rules/sdd-leader.md",
        templateRel: "junie/rules/sdd-leader.md",
      },
      ...SDD_AGENTS.map((agent) => ({
        projectRel: `.junie/agents/${agent}.md`,
        templateRel: `junie/agents/${agent}.md`,
      })),
    ],
  }),

  cursor: makeDescriptor({
    id: "cursor",
    requiredDirs: (dir) => [`${dir}/agents`, `${dir}/rules`],
    requiredFiles: (dir) => [`${dir}/rules/sdd-leader.mdc`],
    syncPairs: () => [
      {
        projectRel: ".cursor/rules/sdd-leader.mdc",
        templateRel: "cursor/rules/sdd-leader.mdc",
      },
      ...SDD_AGENTS.map((agent) => ({
        projectRel: `.cursor/agents/${agent}.md`,
        templateRel: `cursor/agents/${agent}.md`,
      })),
    ],
  }),

  github: makeDescriptor({
    id: "github",
    detect: (rootDir) =>
      hasFile(path.join(rootDir, ".github/copilot-instructions.md")) ||
      hasDirectory(path.join(rootDir, ".github/agents")),
    requiredDirs: (dir) => [`${dir}/agents`],
    requiredFiles: (dir) => [`${dir}/copilot-instructions.md`],
    syncPairs: () => [
      {
        projectRel: ".github/copilot-instructions.md",
        templateRel: "github/copilot-instructions.md",
      },
      ...SDD_AGENTS.map((agent) => ({
        projectRel: `.github/agents/${agent}.agent.md`,
        templateRel: `github/agents/${agent}.agent.md`,
      })),
    ],
  }),
};

export function getActivePlatformEntryFiles(
  activePlatforms: readonly AgentPlatform[],
): readonly string[] {
  const entryFiles: string[] = [];
  for (const platform of activePlatforms) {
    const entryFile = PLATFORM_REGISTRY[platform].rootEntryFile;
    if (entryFile !== undefined) {
      entryFiles.push(entryFile);
    }
  }
  return entryFiles;
}

export function detectProjectPlatforms(
  rootDir: string,
): readonly AgentPlatform[] {
  if (!hasDirectory(rootDir)) {
    return [];
  }

  return AGENT_PLATFORMS.filter((platform) =>
    PLATFORM_REGISTRY[platform].isDetectedInProject(rootDir),
  );
}

export function resolveActivePlatforms(
  ctx: PlatformResolutionInput,
): readonly AgentPlatform[] {
  if (ctx.mode === "template") {
    return [...AGENT_PLATFORMS];
  }

  if (ctx.requestedPlatforms !== undefined) {
    const requestedSet = new Set<AgentPlatform>(ctx.requestedPlatforms);
    return AGENT_PLATFORMS.filter((platform) => requestedSet.has(platform));
  }

  if (ctx.canonicalTemplateRoot !== undefined) {
    return [...AGENT_PLATFORMS];
  }

  return detectProjectPlatforms(ctx.rootDir);
}
