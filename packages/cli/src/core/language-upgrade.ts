import { AGENT_PLATFORMS } from "../const/agent-platforms.const.js";
import type {
  HarnessPlanCandidate,
  PlannedFileOperation,
} from "../interfaces/index.js";
import { ConfigConflictError } from "../errors/index.js";
import { readTextIfFile } from "./fs.util.js";
import {
  buildPlanCandidates,
  readTemplateFile,
  resolveContainedTargetPath,
} from "./plan-paths.util.js";
import { extractManagedBlocks } from "./managed-blocks.js";

const LANGUAGE_SECTION = /^## SDD Output Language\r?$/m;
const CORE_GUIDES = [
  "AGENTS.md",
  "CHECKPOINTS.md",
  "docs/specs.md",
  "docs/conventions.md",
  "specs/README.md",
];
const LEGACY_GUIDE_TEXT =
  /strict English EARS|English spec files|English specification directory/;
const LEGACY_PLATFORM_ENTRIES: Readonly<Record<string, RegExp>> = {
  "GEMINI.md":
    /^(\s*- `spec_author` — authors )English EARS specs( \(`specs\/<name>\/\{requirements,design,tasks\}\.md`\) and stops at `spec_ready`\.\r?)$/m,
  ".github/copilot-instructions.md":
    /^(\s*- `spec_author` \(`\.github\/agents\/spec_author\.agent\.md`\) — authors )English EARS specifications( \(`specs\/<name>\/\{requirements,design,tasks\}\.md`\) and stops at `spec_ready`\.\r?)$/m,
};
const POLICY_REFERENCE = "`sdd.config.json` in the project root";

export function legacyLanguageCandidates(
  rootDir: string,
): readonly HarnessPlanCandidate[] {
  return buildPlanCandidates(AGENT_PLATFORMS).filter((candidate) => {
    const entryPattern = LEGACY_PLATFORM_ENTRIES[candidate.projectRel];
    if (
      !CORE_GUIDES.includes(candidate.projectRel) &&
      entryPattern === undefined &&
      !candidate.templateRel.includes("/agents/") &&
      candidate.templateRel !== "dsh/cordis.patch.yml"
    )
      return false;
    const existing = readTextIfFile(
      resolveContainedTargetPath(rootDir, candidate.projectRel),
    );
    if (existing === undefined) return false;
    if (entryPattern !== undefined) return entryPattern.test(existing);
    return CORE_GUIDES.includes(candidate.projectRel)
      ? !LANGUAGE_SECTION.test(existing) &&
          (["AGENTS.md", "docs/specs.md", "docs/conventions.md"].includes(
            candidate.projectRel,
          ) ||
            LEGACY_GUIDE_TEXT.test(existing))
      : !existing.includes(POLICY_REFERENCE);
  });
}

export function rejectSkippedLanguageUpgrade(
  candidates: readonly HarnessPlanCandidate[],
): void {
  if (candidates.length === 0) return;
  throw new ConfigConflictError(
    candidates.map((candidate) => ({
      kind: "setting_conflict",
      filePath: candidate.projectRel,
      message:
        "Spanish output requires updating legacy SDD instructions. Choose merge or overwrite.",
    })),
  );
}

export function upgradeLanguageGuide(
  candidate: HarnessPlanCandidate,
  operation: PlannedFileOperation,
  targetPath: string,
  templateRoot: string,
): PlannedFileOperation {
  if (candidate.category === "platform") {
    const entryPattern = LEGACY_PLATFORM_ENTRIES[candidate.projectRel];
    if (entryPattern === undefined) return operation;
    const kind =
      candidate.projectRel === "GEMINI.md" ? "specs" : "specifications";
    return {
      ...operation,
      content: operation.content.replace(
        entryPattern,
        `$1EARS ${kind} in the effective output language$2`,
      ),
    };
  }
  const existing =
    operation.action === "skip"
      ? readTextIfFile(targetPath)
      : operation.content;
  if (existing === undefined || LANGUAGE_SECTION.test(existing))
    return operation;
  const template = readTemplateFile(templateRoot, candidate.templateRel);
  const sectionStart = template.search(LANGUAGE_SECTION);
  const blocks = extractManagedBlocks(existing);
  let content = existing;
  for (const [index, block] of blocks.entries()) {
    content = content.replace(block.raw, `\u0000${String(index)}\u0000`);
  }
  content = content
    .replaceAll("strict English EARS notation", "strict EARS notation")
    .replace(
      "all three English spec files",
      "all three spec files in the feature's output language",
    )
    .replace(
      "English specification directory",
      "specification directory in the feature's output language",
    )
    .replace(
      "uses strict EARS notation (`SHALL` / `SHALL NOT`, see `docs/specs.md`)",
      "uses strict EARS notation for the feature's output language (see `docs/specs.md`)",
    )
    .replaceAll(
      " in English and transitions status",
      " in the effective output language and transitions status",
    )
    .replace(
      "- Always use **English** in code, identifiers, comments, SDD templates, specs, and commit messages.",
      "- Use English in code, identifiers, comments, and reusable SDD templates. Use the effective output language for workflow prose.",
    )
    .replace(
      "spec files are authored strictly in **English**.",
      "spec files use the feature's effective output language.",
    )
    .replace(
      "Requirements are written strictly in English using **EARS**",
      "English requirements use **EARS**",
    )
    .replace(
      "Never combine multiple `SHALL` clauses",
      "Never combine multiple normative clauses",
    )
    .replace(
      ". Use only `SHALL` or `SHALL NOT`.",
      ". For English, use only `SHALL` or `SHALL NOT`.",
    )
    .replace(
      "**Code, identifiers, comments, specs, and commit messages:**",
      "**Code, identifiers, comments, and reusable SDD templates:**",
    )
    .replace(
      "**Code, identifiers, comments, SDD templates, specs (`AGENTS.md`, `docs/`, `specs/`, `progress/`), and commit messages:**",
      "**Code, identifiers, comments, and reusable SDD templates:**",
    );
  for (const [index, block] of blocks.entries()) {
    content = content.replace(`\u0000${String(index)}\u0000`, () => block.raw);
  }
  const newline = existing.includes("\r\n") ? "\r\n" : "\n";
  if (sectionStart >= 0) {
    content = `${content.trimEnd()}${newline}${newline}${template.slice(sectionStart).replace(/\r?\n/g, newline)}`;
  }
  return {
    ...operation,
    action: operation.action === "skip" ? "merge" : operation.action,
    content,
    preservesManagedBlocks: blocks.length > 0,
  };
}
