import fs from "node:fs";
import path from "node:path";
import {
  CANONICAL_CORE_FILES,
  CORE_NO_SKILL_FILES,
  LEADER_SPECIALIST_AGENTS,
  SDD_AGENTS,
} from "../constants.js";
import {
  normalizeLineEndings,
  stripManagedBlocks,
} from "../parsers/markdown.js";
import type { AgentPlatform, SddAgentName } from "../types.js";
import {
  getActivePlatformEntryFiles,
  PLATFORM_REGISTRY,
  type CanonicalSyncPair,
} from "./platform-registry.js";
import { validateAgentsPlatform } from "./platforms/agents-platform.validator.js";
import { validateClaudePlatform } from "./platforms/claude-platform.validator.js";
import { validateCodexPlatform } from "./platforms/codex-platform.validator.js";
import { validateCursorPlatform } from "./platforms/cursor-platform.validator.js";
import { validateDshPlatform } from "./platforms/dsh-platform.validator.js";
import { validateGeminiPlatform } from "./platforms/gemini-platform.validator.js";
import { validateGithubPlatform } from "./platforms/github-platform.validator.js";
import { validateJuniePlatform } from "./platforms/junie-platform.validator.js";
import { validateOpenCodePlatform } from "./platforms/opencode-platform.validator.js";
import {
  scanForbiddenReferences,
  type ParsedAgentSignature,
  type PlatformValidatorFn,
} from "./platforms/shared.js";
import {
  isExistingDirectory,
  isExistingFile,
  readProjectFile,
  type ValidationContext,
} from "./structure.validator.js";

const PLATFORM_VALIDATORS: Readonly<
  Record<AgentPlatform, PlatformValidatorFn>
> = {
  agents: validateAgentsPlatform,
  claude: validateClaudePlatform,
  codex: validateCodexPlatform,
  gemini: validateGeminiPlatform,
  opencode: validateOpenCodePlatform,
  dsh: validateDshPlatform,
  junie: validateJuniePlatform,
  cursor: validateCursorPlatform,
  github: validateGithubPlatform,
};

const DEFAULT_LEADER_PATTERN =
  /\bdefault\b[^\n]{0,80}\bleader\b|\bleader\b[^\n]{0,80}\bdefault\b/i;

function validateRootAgentsDefaultLeader(ctx: ValidationContext): void {
  const file = readProjectFile(ctx, "AGENTS.md");
  if (!file.exists) {
    return;
  }

  const stripped = stripManagedBlocks(file.content);
  if (!DEFAULT_LEADER_PATTERN.test(stripped)) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message:
        '"AGENTS.md" must establish "leader" as the default SDD workflow orchestrator.',
      filePath: "AGENTS.md",
    });
  }

  for (const specialist of LEADER_SPECIALIST_AGENTS) {
    if (!new RegExp(`\\b${specialist}\\b`).test(stripped)) {
      ctx.issues.push({
        code: "AGENT_DEFAULT_MISCONFIGURED",
        severity: "error",
        message: `"AGENTS.md" must document specialist agent "${specialist}".`,
        filePath: "AGENTS.md",
      });
    }
  }
}

function comparePlatformParity(
  ctx: ValidationContext,
  agent: SddAgentName,
  signatures: readonly ParsedAgentSignature[],
): void {
  if (signatures.length < 2) {
    return;
  }

  const baseline = signatures[0];
  if (baseline === undefined) {
    return;
  }

  for (let index = 1; index < signatures.length; index += 1) {
    const candidate = signatures[index];
    if (candidate === undefined) {
      continue;
    }

    if (baseline.h1 !== candidate.h1) {
      ctx.issues.push({
        code: "AGENT_PARITY_MISMATCH",
        severity: "error",
        message: `Agent "${agent}" H1 heading mismatch between ${baseline.platform} ("${baseline.h1}") and ${candidate.platform} ("${candidate.h1}").`,
        filePath: candidate.filePath,
      });
    }

    const h2Matches =
      baseline.h2List.length === candidate.h2List.length &&
      baseline.h2List.every(
        (heading, pos) => heading === candidate.h2List[pos],
      );
    if (!h2Matches) {
      ctx.issues.push({
        code: "AGENT_PARITY_MISMATCH",
        severity: "error",
        message: `Agent "${agent}" level-2 section headings differ between ${baseline.platform} and ${candidate.platform}.`,
        filePath: candidate.filePath,
      });
    }

    const contractsMatch =
      baseline.outputContracts.length === candidate.outputContracts.length &&
      baseline.outputContracts.every(
        (contract, pos) => contract === candidate.outputContracts[pos],
      );
    if (!contractsMatch) {
      ctx.issues.push({
        code: "AGENT_PARITY_MISMATCH",
        severity: "error",
        message: `Agent "${agent}" output contracts differ between ${baseline.platform} and ${candidate.platform}.`,
        filePath: candidate.filePath,
      });
    }
  }
}

function normalizeForCanonicalCompare(
  relativePath: string,
  content: string,
): string {
  const normalized =
    relativePath === "AGENTS.md"
      ? stripManagedBlocks(content)
      : normalizeLineEndings(content);
  return normalized.trimEnd();
}

function validateCanonicalSync(ctx: ValidationContext): void {
  if (ctx.mode !== "project" || ctx.canonicalTemplateRoot === undefined) {
    return;
  }

  const canonicalRoot = path.resolve(ctx.canonicalTemplateRoot);
  if (!isExistingDirectory(canonicalRoot)) {
    ctx.issues.push({
      code: "CANONICAL_SYNC_MISMATCH",
      severity: "error",
      message: `Canonical template root directory does not exist: "${canonicalRoot}".`,
      filePath: ".",
    });
    return;
  }

  const pairs: CanonicalSyncPair[] = [
    ...CANONICAL_CORE_FILES.map((file) => ({
      projectRel: file,
      templateRel: file,
    })),
    ...ctx.activePlatforms.flatMap((platform) =>
      PLATFORM_REGISTRY[platform].getCanonicalSyncPairs(),
    ),
  ];

  for (const pair of pairs) {
    const projectFile = readProjectFile(ctx, pair.projectRel);
    if (!projectFile.exists) {
      continue;
    }

    const templateAbsPath = path.join(canonicalRoot, pair.templateRel);
    if (!isExistingFile(templateAbsPath)) {
      ctx.issues.push({
        code: "CANONICAL_SYNC_MISMATCH",
        severity: "error",
        message: `Canonical template file missing: "${pair.templateRel}".`,
        filePath: pair.projectRel,
      });
      continue;
    }

    const templateContent = fs.readFileSync(templateAbsPath, "utf8");
    const expected = normalizeForCanonicalCompare(
      pair.templateRel,
      templateContent,
    );
    const actual = normalizeForCanonicalCompare(
      pair.projectRel,
      projectFile.content,
    );

    if (actual !== expected) {
      ctx.issues.push({
        code: "CANONICAL_SYNC_MISMATCH",
        severity: "error",
        message: `File "${pair.projectRel}" is out of sync with canonical template "${pair.templateRel}".`,
        filePath: pair.projectRel,
      });
    }
  }
}

export function validateAgents(ctx: ValidationContext): void {
  const activeEntryFiles = getActivePlatformEntryFiles(ctx.activePlatforms);
  const coreNoSkillFiles = [...CORE_NO_SKILL_FILES, ...activeEntryFiles];

  for (const coreFile of coreNoSkillFiles) {
    const file = readProjectFile(ctx, coreFile);
    if (file.exists) {
      scanForbiddenReferences(
        ctx,
        coreFile,
        file.content,
        coreFile === "AGENTS.md",
      );
    }
  }

  validateRootAgentsDefaultLeader(ctx);

  const signaturesByAgent = new Map<SddAgentName, ParsedAgentSignature[]>();
  for (const agent of SDD_AGENTS) {
    signaturesByAgent.set(agent, []);
  }

  for (const platform of ctx.activePlatforms) {
    const platformSignatures = PLATFORM_VALIDATORS[platform](ctx);
    for (const signature of platformSignatures) {
      signaturesByAgent.get(signature.agent)?.push(signature);
    }
  }

  for (const agent of SDD_AGENTS) {
    const signatures = signaturesByAgent.get(agent) ?? [];
    comparePlatformParity(ctx, agent, signatures);
  }

  validateCanonicalSync(ctx);
}
