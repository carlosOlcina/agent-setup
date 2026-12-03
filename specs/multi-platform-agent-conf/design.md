# Design — `multi-platform-agent-conf`

## 1. Architectural Overview

This feature expands `packages/agent-conf` (`@repo/agent-conf`) from three coding-agent platforms (`agents`, `claude`, `codex`) to **all nine dot-free platform directories covering ten coding-agent tools**:

1. `agents/` → `.agents/` — **Unified Antigravity + Universal `.agents` Standard** (plus root `AGENTS.md`)
2. `claude/` → `.claude/` — **Claude Code** (plus root `CLAUDE.md`)
3. `codex/` → `.codex/` — **OpenAI Codex** (plus root `AGENTS.md`)
4. `gemini/` → `.gemini/` — **Gemini CLI** (plus root `GEMINI.md`)
5. `opencode/` → `.opencode/` — **OpenCode V2**
6. `dsh/` → `.dsh/` — **DeepSeek Harness** (Cordis bundle patch)
7. `junie/` → `.junie/` — **JetBrains Junie**
8. `cursor/` → `.cursor/` — **Cursor**
9. `github/` → `.github/` — **GitHub Copilot**

Across every platform, the architecture preserves four core invariants:

- **Five Pure English SDD Agents Only:** `leader`, `spec_author`, `implementer`, `reviewer`, and `commiter` (mapped to hyphenated Cordis preset ID `spec-author` in DeepSeek Harness where preset IDs require `^[a-z0-9-]+$`), with zero skills, zero `secure-auditer`, zero `skill-generator`, zero residual Spanish prose, and zero target-stack coupling inside `packages/agent-conf`.
- **Default Project Agent (`leader`) Everywhere:** Every platform uses its verified official upstream mechanism (native default-agent config key where available, or always-on rule / root instruction context where the tool uses session-level instruction loading) so sessions start in the SDD `leader` orchestrator role by default.
- **Zero-Runtime-Dependency Validation Library & Read-Only CLI:** Built solely on Node.js >= 24 built-in modules (`node:fs`, `node:path`, `node:process`, `node:url`), adding a focused block-YAML parser (`src/parsers/yaml.ts`), typed JSON object helper (`src/parsers/json.ts`), extended YAML frontmatter object-list parsing (`src/parsers/frontmatter.ts`), declarative platform registry (`src/validators/platform-registry.ts`), modular per-platform validators (`src/validators/platforms/`), project-mode platform auto-detection, explicit `platforms` / `--platforms <csv>` filtering, and strict 9-platform enforcement in `template` mode and unqualified `canonicalTemplateRoot` mode.
- **Full 9-Platform Dogfooding in `Olcina-IA`:** All nine dot-prefixed platform directories plus `AGENTS.md` (preserving the Turborepo managed block), `CLAUDE.md`, `GEMINI.md`, and `CHECKPOINTS.md` are synchronized at the root of `Olcina-IA` and verified continuously by `pnpm test`.

```mermaid
flowchart TD
    subgraph Pkg["packages/agent-conf (@repo/agent-conf)"]
        Core["English Invariant Core & Root Entries\nAGENTS.md, CLAUDE.md, GEMINI.md\nCHECKPOINTS.md, docs/specs.md, specs/README.md, progress/*"]
        Platforms["9 Dot-Free Platforms (10 Tools, 5 Pure SDD Agents, Default leader)\nagents/ | claude/ | codex/ | gemini/ | opencode/\ndsh/ | junie/ | cursor/ | github/"]
        Parsers["Zero-Dep Parsers (src/parsers/)\nfrontmatter.ts | yaml.ts | toml.ts | json.ts | markdown.ts"]
        Validators["Platform Registry & Modular Validators (src/validators/)\nplatform-registry.ts | structure | docs-adapter | agents | platforms/* | specs"]
    end

    subgraph Consumer["Consumer Repository (Olcina-IA or Heterogeneous Repo)"]
        AutoDetect["Auto-detected present platforms\nor explicit --platforms / options.platforms\nor all 9 platforms under canonicalTemplateRoot"]
    end

    Pkg -->|"mode: template (all 9 required)"| Validators
    Consumer -->|"mode: project"| Validators
    Parsers --> Validators
```

---

## 2. Affected Files and Package Structure

### 2.1 Updated Directory Tree of `packages/agent-conf/`

```text
packages/agent-conf/
├── package.json                       # Unchanged zero-runtime-dependency manifest
├── README.md                          # Updated for all 9 platforms, default leader, --platforms
├── AGENTS.md                          # Updated Repository Map (9 platforms) + default leader rule
├── CLAUDE.md                          # Updated to document .claude/settings.json default leader
├── GEMINI.md                          # NEW: Gemini CLI root instruction directing default leader orchestration
├── CHECKPOINTS.md                     # Updated C1 to reflect multi-platform root entry files
├── feature_list.json                  # Unchanged adapter template
├── agents/                            # Unified Antigravity + universal .agents standard
│   ├── rules/
│   │   └── sdd-leader.md              # NEW: trigger: always_on
│   └── agents/
│       ├── leader.md                  # mainAgent: true
│       ├── spec_author.md             # mainAgent: false
│       ├── implementer.md             # mainAgent: false
│       ├── reviewer.md                # mainAgent: false
│       └── commiter.md                # Updated: mainAgent: false
├── claude/                            # Claude Code
│   ├── settings.json                  # NEW: {"agent": "leader"}
│   └── agents/
│       └── {leader,spec_author,implementer,reviewer,commiter}.md
├── codex/                             # OpenAI Codex
│   ├── config.toml
│   └── agents/
│       └── {leader,spec_author,implementer,reviewer,commiter}.toml
├── gemini/                            # NEW: Gemini CLI
│   ├── settings.json                  # {"context": {"fileName": ["GEMINI.md", "AGENTS.md"]}}
│   └── agents/
│       └── {leader,spec_author,implementer,reviewer,commiter}.md
├── opencode/                          # NEW: OpenCode V2
│   ├── opencode.json                  # {"$schema": "https://opencode.ai/config.json", "default_agent": "leader"}
│   └── agents/
│       └── {leader,spec_author,implementer,reviewer,commiter}.md
├── dsh/                               # NEW: DeepSeek Harness (Cordis bundle)
│   ├── package.json                   # Stack-neutral name "sdd-agent-conf-dsh", dsh.bundle.patch
│   └── cordis.patch.yml               # agent-preset-registry default: leader + 5 presets
├── junie/                             # NEW: JetBrains Junie
│   ├── config.json                    # {} (valid minimal JSON object; no junie/AGENTS.md override)
│   ├── rules/
│   │   └── sdd-leader.md              # Combines with root AGENTS.md
│   └── agents/
│       └── {leader,spec_author,implementer,reviewer,commiter}.md
├── cursor/                            # NEW: Cursor
│   ├── rules/
│   │   └── sdd-leader.mdc             # alwaysApply: true (.mdc extension required)
│   └── agents/
│       └── {leader,spec_author,implementer,reviewer,commiter}.md
├── github/                            # NEW: GitHub Copilot
│   ├── copilot-instructions.md        # Default session instructions referencing AGENTS.md + leader
│   └── agents/
│       └── {leader,spec_author,implementer,reviewer,commiter}.agent.md
├── docs/                              # Existing English SDD docs & adapter templates
├── progress/                          # Existing English progress templates
├── specs/                             # Existing specs/README.md
├── src/
│   ├── index.ts                       # Export updated constants, types, validators, CLI
│   ├── constants.ts                   # 9 platforms, rule codes, DSH mapping, forbidden patterns
│   ├── types.ts                       # Updated ValidateHarnessOptions, ValidationSummary
│   ├── errors.ts                      # Reused CliUsageError & HarnessValidationError
│   ├── validator.ts                   # Option validation (platforms), checkedPlatforms summary
│   ├── cli.ts                         # Add --platforms <csv> / --platforms=<csv>
│   ├── parsers/
│   │   ├── frontmatter.ts             # Extended to parse YAML object lists (OpenCode V2 permissions)
│   │   ├── json.ts                    # NEW: line-aware JSON object parser helper
│   │   ├── yaml.ts                    # NEW: zero-dep nested block YAML parser (Cordis patch)
│   │   ├── toml.ts                    # Existing TOML parser
│   │   └── markdown.ts                # Existing Markdown & non-English scanner
│   └── validators/
│       ├── platform-registry.ts       # NEW: declarative metadata, platform resolution, sync pairs
│       ├── structure.validator.ts     # Updated for 9 platforms, auto-detect, conditional entry files
│       ├── docs-adapter.validator.ts  # Updated placeholder scanning for active entry files
│       ├── agents.validator.ts        # Orchestrates active platform validators, parity, canonical sync
│       ├── specs.validator.ts         # Unchanged English EARS & feature_list validator
│       └── platforms/
│           ├── shared.ts              # NEW: shared signature builder, forbidden/non-English helpers
│           ├── agents-platform.validator.ts   # NEW: Antigravity + .agents
│           ├── claude-platform.validator.ts   # NEW: Claude Code
│           ├── codex-platform.validator.ts    # NEW: OpenAI Codex
│           ├── gemini-platform.validator.ts   # NEW: Gemini CLI
│           ├── opencode-platform.validator.ts # NEW: OpenCode V2
│           ├── dsh-platform.validator.ts      # NEW: DeepSeek Harness Cordis bundle
│           ├── junie-platform.validator.ts    # NEW: JetBrains Junie
│           ├── cursor-platform.validator.ts   # NEW: Cursor
│           └── github-platform.validator.ts   # NEW: GitHub Copilot
└── tests/
    ├── helpers.ts                     # Updated: multi-platform fixture builder with optional platforms
    ├── parsers.test.ts                # NEW: unit tests for yaml, json, frontmatter object lists
    ├── package-templates.test.ts      # Updated: verify all 9 dot-free dirs, 63 template files
    ├── cli.test.ts                    # Updated: --platforms happy/error paths and read-only checks
    ├── project-adapter.test.ts        # Updated: auto-detect, subset, .github/workflows, canonical 9
    ├── agents-validation.test.ts      # Updated: all 9 platforms syntax, default-agent, tools, parity
    ├── specs-validation.test.ts       # Existing English EARS tests
    └── dogfooding-repo.test.ts        # Updated: full 9-platform Olcina-IA dogfooding verification
```

### 2.2 Repository-Wide Files Created or Modified

| Path                                                                                                                | Action          | Purpose                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `packages/agent-conf/{AGENTS.md,CLAUDE.md,CHECKPOINTS.md,README.md}`                                                | Modify          | Document 9 platforms, default `leader` orchestration, and `--platforms` CLI/API (`R1`, `R2`, `R21`).                               |
| `packages/agent-conf/GEMINI.md`                                                                                     | Create          | Gemini CLI root context instruction directing default `leader` orchestration (`R2`, `R7`).                                         |
| `packages/agent-conf/agents/rules/sdd-leader.md` & `agents/agents/commiter.md`                                      | Create / Modify | Add `trigger: always_on` rule; enforce `mainAgent: false` on `commiter.md` (`R1`, `R6`).                                           |
| `packages/agent-conf/claude/settings.json`                                                                          | Create          | Configure native default agent `{"agent": "leader"}` (`R1`, `R5`).                                                                 |
| `packages/agent-conf/{gemini,opencode,dsh,junie,cursor,github}/**`                                                  | Create          | Author all 6 new dot-free platform templates strictly in English, stack-agnostic, skill-free (`R1`, `R3`, `R4`, `R5`–`R8`).        |
| `packages/agent-conf/src/**`                                                                                        | Create / Modify | Add zero-dep YAML/JSON parsers, extend frontmatter parser, add platform registry & 9 platform validators, update CLI (`R9`–`R19`). |
| `packages/agent-conf/tests/**`                                                                                      | Create / Modify | Cover every requirement `R1`–`R21` with happy-path and error-path tests (`R1`–`R21`).                                              |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `CHECKPOINTS.md` (repo root)                                                 | Create / Modify | Synchronize English root entry files in `Olcina-IA`, preserving `<!-- BEGIN:turborepo-agent-rules -->` in `AGENTS.md` (`R20`).     |
| `.agents/`, `.claude/`, `.codex/`, `.gemini/`, `.opencode/`, `.dsh/`, `.junie/`, `.cursor/`, `.github/` (repo root) | Create / Modify | Synchronize all 9 dot-prefixed platform directories in `Olcina-IA` with full canonical parity (`R20`).                             |
| `docs/architecture.md` (repo root)                                                                                  | Modify          | Update `@repo/agent-conf` description to document all 9 dot-free platform directories and default `leader` setup (`R21`).          |

---

## 3. Per-Platform Schemas, Default-Agent Contracts, and Tool Restrictions

Every agent prompt body across all 9 platforms (including `@deepseek-ai/dsh-persona` `config.prefix` in DeepSeek Harness) preserves identical H1 heading, ordered H2 headings, and required output contracts for each of the five SDD agents (`leader`, `spec_author`, `implementer`, `reviewer`, `commiter`).

| Platform                               | Dir (`template` / `project`) | Default-Agent (`leader`) Mechanism & Contract                                                                                                                                                                                                                          | Agent File Pattern & Required Metadata                                                                                                                                                                                                                                                                                                                                                 | Role Tool / Permission Restrictions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Antigravity + `.agents`** (`agents`) | `agents/` / `.agents/`       | `rules/sdd-leader.md` (`trigger: always_on`, non-empty `description`, body mentions `AGENTS.md`, `leader`, and 4 specialists); `agents/leader.md` has `mainAgent: true`, other 4 have `mainAgent: false`; root `AGENTS.md` establishes `leader` default orchestration. | `agents/<agent>.md` — YAML frontmatter: `name`, `description`, `model: inherit`, `mainAgent`, `subagent: true`, `tools: [...]`.                                                                                                                                                                                                                                                        | `leader`: requires `invoke_subagent`; `spec_author`: forbids `run_command`, `invoke_subagent`; `implementer`: forbids `invoke_subagent`; `reviewer`/`commiter`: forbid `replace_file_content`, `invoke_subagent`.                                                                                                                                                                                                                                                                                                                      |
| **Claude Code** (`claude`)             | `claude/` / `.claude/`       | `settings.json` JSON object with `"agent": "leader"`; root `CLAUDE.md` starts with `@AGENTS.md` and documents `leader` default agent.                                                                                                                                  | `agents/<agent>.md` — YAML frontmatter: `name`, `description`, `model: inherit`, `tools` and/or `disallowedTools`.                                                                                                                                                                                                                                                                     | `leader`: `tools` requires `Agent(spec_author, implementer, reviewer, commiter)` exclusively; `spec_author`: forbids `Bash`, `Agent`; `implementer`: requires `Agent` in `disallowedTools`; `reviewer`/`commiter`: forbid `Edit`, `Agent`.                                                                                                                                                                                                                                                                                             |
| **OpenAI Codex** (`codex`)             | `codex/` / `.codex/`         | `config.toml` sets `features.multi_agent = true`, `agents.enabled = true`, `agents.max_concurrent_threads_per_session >= 1`; root `AGENTS.md` directs root thread as SDD `leader`.                                                                                     | `agents/<agent>.toml` — TOML: `name`, `description`, `developer_instructions`.                                                                                                                                                                                                                                                                                                         | `spec_author`: requires `[features] shell_tool = false`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Gemini CLI** (`gemini`)              | `gemini/` / `.gemini/`       | `settings.json` JSON object with `context.fileName` array containing `"GEMINI.md"` and `"AGENTS.md"`; root `GEMINI.md` directs primary session to follow `AGENTS.md` as SDD `leader` delegating to the 4 subagents.                                                    | `agents/<agent>.md` — YAML frontmatter: `name`, `description`, `kind: local`, `model: inherit`, `tools: [...]`.                                                                                                                                                                                                                                                                        | `spec_author`: forbids `run_shell_command`; `reviewer`/`commiter`: forbid `replace`.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **OpenCode V2** (`opencode`)           | `opencode/` / `.opencode/`   | `opencode.json` JSON object with non-empty `"$schema"` (`"https://opencode.ai/config.json"`) and `"default_agent": "leader"`.                                                                                                                                          | `agents/<agent>.md` — V2 YAML frontmatter: `description`, `mode` (`primary` for `leader`, `subagent` for other 4), `permissions: [{action, resource, effect}]`. Rejects V1 keys (`tools`, `permission`, `maxSteps`, `disable`, `prompt`).                                                                                                                                              | All 5: deny `skill` `*` (no later allow). `leader`: denies `subagent` `*` then allows exclusively `spec_author`, `implementer`, `reviewer`, `commiter`. `spec_author`: denies `shell` `*` and `subagent` `*`. `implementer`: denies `subagent` `*`. `reviewer`: denies `edit` `*` (allowing only `progress/review_*.md`) and denies `subagent` `*`. `commiter`: denies `edit` `*` (allowing only `progress/pr_*.md`) and denies `subagent` `*`.                                                                                        |
| **DeepSeek Harness** (`dsh`)           | `dsh/` / `.dsh/`             | `package.json` (`"name": "sdd-agent-conf-dsh"`, stack-neutral, `dsh.bundle.patch: "./cordis.patch.yml"`); `cordis.patch.yml` includes entry `id: agent-preset-registry`, `name: "@deepseek-ai/dsh-agent-preset-registry"`, `config.default: "leader"`.                 | `cordis.patch.yml` `insert` sequence contains exclusively 5 `@deepseek-ai/dsh-agent-preset` entries with `config.id` matching `^[a-z0-9-]+$` (`leader`, `spec-author`, `implementer`, `reviewer`, `commiter`), non-empty `config.name`/`config.description`, positive integer `config.order`, `@deepseek-ai/dsh-persona` (`config.prefix`), and `@deepseek-ai/dsh-agent-instructions`. | All 5: forbid `@deepseek-ai/dsh-skill-filesystem` and `@deepseek-ai/dsh-tool-skill` (`AGENT_FORBIDDEN_REFERENCE`). `leader`: requires `@deepseek-ai/dsh-tool-subagent` and `@deepseek-ai/dsh-tool-subagent-control`. `spec-author`: forbids `@deepseek-ai/dsh-tool-bash`, `@deepseek-ai/dsh-tool-pwsh`, `@deepseek-ai/dsh-tool-subagent`. `implementer`: forbids `@deepseek-ai/dsh-tool-subagent`. `reviewer`/`commiter`: require `@deepseek-ai/dsh-tool-fs` with `config.edit === false` and forbid `@deepseek-ai/dsh-tool-subagent`. |
| **JetBrains Junie** (`junie`)          | `junie/` / `.junie/`         | `config.json` valid JSON object (`{}`); `rules/sdd-leader.md` non-empty English rule referencing `AGENTS.md`, `leader`, and all 4 specialists; `junie/AGENTS.md` (`.junie/AGENTS.md`) MUST NOT exist so root `AGENTS.md` is not overridden.                            | `agents/<agent>.md` — YAML frontmatter: `name`, `description`, `tools: [...]`, optional `disallowedTools: [...]`.                                                                                                                                                                                                                                                                      | `spec_author`: forbids `Bash` in `tools` and requires `Bash` in `disallowedTools`; `reviewer`/`commiter`: forbid `Edit` in `tools` and require `Edit` in `disallowedTools`.                                                                                                                                                                                                                                                                                                                                                            |
| **Cursor** (`cursor`)                  | `cursor/` / `.cursor/`       | `rules/sdd-leader.mdc` (`.mdc` extension mandatory) with YAML frontmatter `alwaysApply: true`, non-empty `description`, and body referencing `AGENTS.md`, `leader`, and all 4 specialists.                                                                             | `agents/<agent>.md` — YAML frontmatter: `name`, `description`, `model: inherit`.                                                                                                                                                                                                                                                                                                       | All 5: forbid `readonly: true` because every SDD agent writes specs, code, or `progress/*.md` reports.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **GitHub Copilot** (`github`)          | `github/` / `.github/`       | `copilot-instructions.md` non-empty English file referencing `AGENTS.md`, `leader`, and all 4 specialists.                                                                                                                                                             | `agents/<agent>.agent.md` — YAML frontmatter: `name`, `description`, `tools: [...]` (using official aliases `read`, `search`, `edit`, `execute`, `agent`), `user-invocable: true`, `disable-model-invocation: false`.                                                                                                                                                                  | `leader`: requires `agent` in `tools`; `spec_author`: forbids `execute`, `agent`; `implementer`: forbids `agent`; `reviewer`/`commiter`: forbid `edit`, `agent` (they run checks/git and emit `progress/*.md` via `execute` while preventing source-code edits at the tool boundary).                                                                                                                                                                                                                                                  |

**Stack-Neutrality Note for `dsh/package.json`:** `packages/agent-conf/dsh/package.json` uses `"name": "sdd-agent-conf-dsh"` (never `@repo/...`) and excludes all stack-coupled identifiers (`Olcina-IA`, `Turborepo`, `turbo.json`, `pnpm`, `Next.js`, `React`, `TypeScript`, `ESLint`, `Prettier`, `Vercel`) so `TEMPLATE_STACK_COUPLED_CONTENT` passes cleanly.

---

## 4. Public Signatures, Contracts, Types, and Parsers

### 4.1 Updated Constants and Types (`src/constants.ts`, `src/types.ts`)

```ts
export const AGENT_PLATFORMS = [
  "agents",
  "claude",
  "codex",
  "gemini",
  "opencode",
  "dsh",
  "junie",
  "cursor",
  "github",
] as const;

export type AgentPlatform = (typeof AGENT_PLATFORMS)[number];

export const TEMPLATE_FORBIDDEN_DOT_DIRS = [
  ".agents",
  ".claude",
  ".codex",
  ".gemini",
  ".opencode",
  ".dsh",
  ".junie",
  ".cursor",
  ".github",
] as const;

export const BASE_HARNESS_FILES = [
  "AGENTS.md",
  "CHECKPOINTS.md",
  "docs/architecture.md",
  "docs/conventions.md",
  "docs/specs.md",
  "docs/verification.md",
  "feature_list.json",
  "progress/current.md",
  "progress/history.md",
  "specs/README.md",
] as const;

export const PLATFORM_ENTRY_FILES: Readonly<
  Partial<Record<AgentPlatform, string>>
> = {
  claude: "CLAUDE.md",
  gemini: "GEMINI.md",
};

export const DSH_PRESET_ID_BY_AGENT: Readonly<Record<SddAgentName, string>> = {
  leader: "leader",
  spec_author: "spec-author",
  implementer: "implementer",
  reviewer: "reviewer",
  commiter: "commiter",
};

export const VALIDATION_RULE_CODES = [
  // ...existing 28 rule codes preserved verbatim...
  "AGENT_DEFAULT_MISCONFIGURED",
] as const;

export interface ValidateHarnessOptions {
  readonly rootDir: string;
  readonly mode: ValidationMode;
  readonly canonicalTemplateRoot?: string;
  readonly platforms?: readonly AgentPlatform[];
}

export interface ValidationSummary {
  readonly rootDir: string;
  readonly mode: ValidationMode;
  readonly checkedPlatforms: readonly AgentPlatform[];
  readonly checkedFiles: number;
  readonly errorCount: number;
  readonly warningCount: number;
}
```

`FORBIDDEN_AGENT_REFERENCE_PATTERNS` is expanded to match skill directory paths across all 9 platforms (`\.?(?:agents|claude|codex|gemini|opencode|dsh|junie|cursor|github)[/\\]skills\b`) plus `@deepseek-ai/dsh-skill-filesystem` and `@deepseek-ai/dsh-tool-skill`.

### 4.2 Zero-Runtime-Dependency Parsers (`src/parsers/`)

1. **`src/parsers/json.ts` (NEW):**

   ```ts
   export interface JsonParseError {
     readonly message: string;
     readonly line: number;
   }
   export type JsonParseResult =
     | { readonly ok: true; readonly data: Readonly<Record<string, unknown>> }
     | { readonly ok: false; readonly error: JsonParseError };

   export function parseJsonObject(content: string): JsonParseResult;
   ```

   Computes a 1-based line number from `SyntaxError` position offsets (defaulting to line `1` when unavailable) and rejects non-object JSON roots (arrays, primitives, `null`).

2. **`src/parsers/yaml.ts` (NEW):**

   ```ts
   export type YamlScalar = string | number | boolean | null;
   export type YamlValue = YamlScalar | readonly YamlValue[] | YamlObject;
   export interface YamlObject {
     readonly [key: string]: YamlValue;
   }
   export interface YamlParseError {
     readonly message: string;
     readonly line: number;
   }
   export type YamlParseResult =
     | { readonly ok: true; readonly data: YamlValue }
     | { readonly ok: false; readonly error: YamlParseError };

   export function parseYaml(content: string): YamlParseResult;
   ```

   Handles the deterministic YAML 1.2 block subset required by DeepSeek Harness Cordis patches:
   - Indentation-scoped block mappings and sequences (including `- key: value` sequence-of-mappings).
   - Multiline block literal (`|`, `|-`, `|+`) and folded (`>`, `>-`, `>+`) scalars preserving exact indentation stripping for `@deepseek-ai/dsh-persona` `config.prefix`.
   - Single-quoted (`'...'`), double-quoted (`"..."`), boolean, numeric, null, and inline array (`[...]`) values.
   - Strict rejection of tab indentation, duplicate mapping keys, unterminated strings, and malformed indentation with exact 1-based line numbers.

3. **`src/parsers/frontmatter.ts` (EXTENDED):**
   ```ts
   export type FrontmatterScalar = string | boolean | number;
   export type FrontmatterObject = Readonly<Record<string, FrontmatterScalar>>;
   export type FrontmatterValue =
     FrontmatterScalar | readonly string[] | readonly FrontmatterObject[];

   export function parseYamlFrontmatter(
     content: string,
   ): FrontmatterParseResult;
   ```
   Extended to parse block lists of flat key-value objects (e.g., OpenCode V2 `permissions:` items written as `- action: edit` followed by indented `resource: "*"` and `effect: deny`, as well as inline flow objects `{ action: "edit", resource: "*", effect: "deny" }`), while remaining 100% backwards-compatible with existing scalar and string-list frontmatter files.

### 4.3 Platform Registry & Active-Platform Resolution (`src/validators/platform-registry.ts`)

```ts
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
  readonly getRequiredPaths: (mode: ValidationMode) => readonly string[];
  readonly getCanonicalSyncPairs: () => readonly CanonicalSyncPair[];
}

export function detectProjectPlatforms(
  rootDir: string,
): readonly AgentPlatform[];
export function resolveActivePlatforms(
  ctx: Pick<
    ValidationContext,
    "rootDir" | "mode" | "canonicalTemplateRoot" | "requestedPlatforms"
  >,
): readonly AgentPlatform[];
```

Resolution rules in `resolveActivePlatforms`:

1. `mode === "template"` → returns all 9 `AGENT_PLATFORMS`.
2. `mode === "project"` with `requestedPlatforms !== undefined` → returns deduplicated `requestedPlatforms` in canonical order.
3. `mode === "project"` with `canonicalTemplateRoot !== undefined` (and no `requestedPlatforms`) → returns all 9 `AGENT_PLATFORMS`.
4. `mode === "project"` otherwise → returns `detectProjectPlatforms(rootDir)`:
   - For `agents`, `claude`, `codex`, `gemini`, `opencode`, `dsh`, `junie`, `cursor`: detected when `.<platform>` directory exists.
   - For `github`: detected when `.github/copilot-instructions.md` file OR `.github/agents` directory exists (preventing false positives on repos that only have `.github/workflows/`).
   - If the detected array is empty, `structure.validator.ts` reports `HARNESS_MISSING_PATH` on `"."`.

### 4.4 CLI Contract (`src/cli.ts`)

New read-only flag:

- `--platforms <csv>` or `--platforms=<csv>` (e.g. `--platforms claude,cursor,github`).
- Parsed by splitting on `,`, trimming each segment, rejecting empty segments, validating each token against `AGENT_PLATFORMS`, and deduplicating in order.
- Combined with `--mode template`, throws `CliUsageError` (`exitCode: 2`).
- Existing flags (`--mode`, `--root`, `--canonical-root`, `--json`, `--help`) and forbidden subcommand rejections (`init`, `update`, `install`, `sync`, `upgrade`) remain strictly read-only.

---

## 5. Error and Exception Handling

- **`TypeError` (Programmatic API Input Validation in `assertValidOptions`):**
  - Thrown when `options.platforms` is provided in `mode: "template"`.
  - Thrown when `options.platforms` is not an array, is an empty array, or contains any value outside `AGENT_PLATFORMS`.
  - Existing checks for invalid `options`, empty `rootDir`, invalid `mode`, or empty `canonicalTemplateRoot` remain unchanged.
- **`CliUsageError` (`src/errors.ts`, `exitCode: 2`, zero disk writes):**
  - Thrown inside `parseCliArgs` when `--platforms` has no value, empty CSV tokens, unknown platform names, or is passed alongside `--mode template`, as well as on unknown flags or forbidden mutation subcommands. Caught in `runCli` and formatted cleanly to `stderr` with usage help and no stack traces.
- **Deterministic `ValidationIssue` Reporting (`validateHarness` Never Throws on Target Content):**
  - Missing platform directories, missing entry files, or zero detected platforms in `project` mode → `HARNESS_MISSING_PATH`.
  - Malformed JSON, TOML, YAML frontmatter, or Cordis YAML patch → `AGENT_INVALID_SYNTAX` with `filePath` and 1-based `line`.
  - Misconfigured native default agent or always-on `leader` rule/instruction → `AGENT_DEFAULT_MISCONFIGURED` with `filePath`.
  - Deprecated OpenCode V1 keys, missing required frontmatter/Cordis metadata, or missing output contracts → `AGENT_INVALID_CONTRACT`.
  - Role tool/permission violations across any of the 9 platforms → `AGENT_ROLE_TOOL_VIOLATION`.
  - Skill directories (`template` mode) → `TEMPLATE_FORBIDDEN_SKILLS_DIR`; dot-prefixed platform dirs (`template` mode) → `TEMPLATE_FORBIDDEN_DOT_DIR`; skill paths, skill plugins, or excluded agents → `AGENT_FORBIDDEN_REFERENCE`.
  - Non-English prose in any canonical file, rule, entry file, or agent prompt → `NON_ENGLISH_CONTENT` with `filePath` and `line`.
  - Heading or output-contract drift across active platforms → `AGENT_PARITY_MISMATCH`.
  - Canonical template drift against `canonicalTemplateRoot` → `CANONICAL_SYNC_MISMATCH`.
- **`HarnessValidationError` (`src/errors.ts`):** Thrown exclusively by `assertValidHarness(options)` when `result.valid === false`.

---

## 6. Discarded Alternatives

### Alternative 1 — Adding Third-Party YAML and Schema Libraries (`yaml`, `js-yaml`, `zod`)

- **Description:** Install an external YAML parser and runtime schema validation package inside `packages/agent-conf` to parse `dsh/cordis.patch.yml` and OpenCode V2 frontmatter.
- **Reason for Rejection:** `@repo/agent-conf` explicitly enforces zero runtime dependencies (`docs/architecture.md`) so the validator runs cleanly on Node >= 24 with zero supply-chain footprint and zero peer-dependency friction with `typescript@7.0.2`. The YAML structures used by Cordis patches and OpenCode V2 frontmatter belong to a small, well-defined block-YAML subset that a focused ~250-line parser (`src/parsers/yaml.ts`) handles deterministically with exact 1-based line numbers.

### Alternative 2 — Creating Ten Separate Platform Folders (`antigravity/` and `agents/` Kept Distinct)

- **Description:** Maintain two separate folders `antigravity/` and `agents/` with duplicated Markdown agent definitions and rules.
- **Reason for Rejection:** Verified upstream documentation confirms Antigravity natively discovers `.agents/agents/`, `.agents/rules/`, and root `AGENTS.md`, which coincides with the universal `.agents` standard. Keeping two distinct directories would duplicate all five agent prompts and risk drift with zero functional benefit. Unifying both under `agents/` → `.agents/` (confirmed by the human) keeps 9 dot-free platform folders covering all 10 tools cleanly.

### Alternative 3 — Unconditionally Requiring All Nine Platforms in `project` Mode (or Auto-Detecting Any `.github/` Directory)

- **Description:** Require every consumer repository validated in `project` mode to contain all nine dot-prefixed directories, or treat the mere presence of `.github/` as an active GitHub Copilot configuration.
- **Reason for Rejection:** Consumer repositories are heterogeneous: a team using only Claude Code and Cursor must not fail validation for lacking `.junie/` or `.dsh/`, and nearly every GitHub repository has `.github/workflows/` without necessarily using GitHub Copilot custom agents. Auto-detecting active platforms (requiring Copilot-specific markers `.github/copilot-instructions.md` or `.github/agents` for `github`), providing explicit `platforms` / `--platforms` filtering, and enforcing all nine platforms in `template` mode and unqualified `canonicalTemplateRoot` mode cleanly balances consumer flexibility with strict `Olcina-IA` dogfooding.
