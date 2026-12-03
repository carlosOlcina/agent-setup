# Design — `client-config-merge`

## 1. Architectural Overview

This feature introduces a **non-destructive per-platform client configuration merge system** in `packages/cli` built directly on the existing Strategy architecture (`PlatformStrategy` in `packages/cli/src/core/platforms/`) together with targeted `project`-mode relaxation in `packages/agent-conf` (`@repo/agent-conf`) for non-conflicting custom client agents and Cordis entries.

Core architectural invariants:

- **Strategy-Owned Platform Merging (`PlatformStrategy`):** Each of the nine platform strategies (`agents`, `claude`, `codex`, `gemini`, `opencode`, `dsh`, `junie`, `cursor`, `github`) owns conflict checking, structured/Markdown merging, and auxiliary client-file inspection (such as root `.claude.json` when already present alongside `.claude/settings.json` for `claude`) for its platform files.
- **Default Non-Destructive `"merge"` Policy (`--merge`):** `"merge"` is added to `ConflictPolicy`, `PlannedFileAction`, `HarnessInstallPlan.counts`, `HELP_TEXT`, and CLI flags (`--merge`, mutually exclusive with `--overwrite` and `--skip-existing`), and becomes the default policy whenever existing platform or configuration files are present in `init`, `add`, interactive conflict resolution, and programmatic APIs.
- **Fail-Fast Zero-Write Planning (`ConfigConflictError`):** All file reads, syntax parsing (via `@repo/agent-conf`'s bundled zero-dependency parsers wrapped cleanly in `src/validator/parsers.ts`), collision checks, SDD-key conflict checks, and merged content generation run inside `planHarnessInstallation` before `executeHarnessPlan` touches disk. Any collision, malformed config, or conflicting SDD setting throws `ConfigConflictError` with zero filesystem mutations.
- **Read-Only, Private, Zero-Dependency `@repo/agent-conf` Preserved:** `packages/agent-conf` remains strictly `"private": true`, zero-runtime-dependency, and read-only. In `"project"` mode without `canonicalTemplateRoot`, `validateDirectoryMembership` and `validateDshPlatform` permit non-conflicting custom client agents and custom Cordis entries without emitting `AGENT_UNEXPECTED_FILE`, while preserving strict 5-agent enforcement in `"template"` mode and `canonicalTemplateRoot` mode, enforcing all 5 SDD agents, and rejecting excluded agents (`secure-auditer`, `skill-generator`) and skill references.

```mermaid
flowchart TD
    Plan["planHarnessInstallation (conflictPolicy = merge default)"] --> CoreAdapter["Core & Adapter Files\n- add mode: skip existing\n- init mode merge: merge AGENTS.md, skip existing project docs/backlog"]
    Plan --> Strat["getPlatformStrategy(platform)"]
    Strat --> TemplateMerge["strategy.prepareContent / mergeContent\n(JSON, TOML, YAML, Markdown/MDC, SDD Agents)"]
    Strat --> AuxInspect["strategy.inspectAuxiliaryFiles\n(e.g. root .claude.json when present)"]
    TemplateMerge --> Collect["Collect ConfigConflictItem[] across all platforms"]
    AuxInspect --> Collect
    Collect -->|"conflicts.length > 0"| Fail["Throw ConfigConflictError (ZERO disk writes)"]
    Collect -->|"conflicts.length === 0"| Exec["executeHarnessPlan -> atomic writes / dry-run"]
```

---

## 2. Affected Files and Module Structure

### 2.1 Files Created or Modified in `packages/cli/`

| Path                                                       | Action          | Responsibility (SRP)                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/cli/src/interfaces/merge.interface.ts`           | Create          | Typed merge, parser-result, conflict (`ConfigConflictKind`, `ConfigConflictItem`), and auxiliary platform file contracts (`0` functions, zero `@repo/agent-conf` imports).                                                                                                   |
| `packages/cli/src/interfaces/harness.interface.ts`         | Modify          | Extend `ConflictPolicy`, `PlannedFileAction`, and `HarnessInstallPlan.counts` with `"merge"`.                                                                                                                                                                                |
| `packages/cli/src/interfaces/platforms.interface.ts`       | Modify          | Extend `PlatformContentContext` (`action: "create" \| "merge" \| "overwrite"`), `PlatformPreparedContent`, and `PlatformStrategy` (`mergeContent`, `inspectAuxiliaryFiles`).                                                                                                 |
| `packages/cli/src/interfaces/cli.interface.ts`             | Modify          | Add `readonly merge: boolean` to `ParsedCliArgs`.                                                                                                                                                                                                                            |
| `packages/cli/src/interfaces/index.ts`                     | Modify          | Re-export all new merge and conflict contracts.                                                                                                                                                                                                                              |
| `packages/cli/src/errors/config-conflict.error.ts`         | Create          | Export `ConfigConflictError` (`exitCode = 1`, `conflicts: readonly ConfigConflictItem[]`), importing only `../interfaces/index.js`.                                                                                                                                          |
| `packages/cli/src/errors/index.ts`                         | Modify          | Re-export `ConfigConflictError`.                                                                                                                                                                                                                                             |
| `packages/cli/src/const/help-text.const.ts`                | Modify          | Document `--merge` option alongside `--overwrite` and `--skip-existing`.                                                                                                                                                                                                     |
| `packages/cli/src/validator/parsers.ts`                    | Create          | Thin wrapper over `@repo/agent-conf` (`parseJsonObject`, `parseToml`, `parseYaml`, `parseYamlFrontmatter`) returning CLI-native `StructuredParseResult<T>` without leaking `@repo/agent-conf` types in `.d.ts`.                                                              |
| `packages/cli/src/core/merge/json-merge.util.ts`           | Create          | Strict JSON object parsing, key/type conflict detection, array union helpers, and recursive non-destructive JSON deep merge.                                                                                                                                                 |
| `packages/cli/src/core/merge/toml-merge.util.ts`           | Create          | Strict TOML parsing via `validator/parsers.js`, Codex SDD table/key conflict detection, non-destructive table merge, and deterministic TOML serialization with round-trip verification.                                                                                      |
| `packages/cli/src/core/merge/yaml-merge.util.ts`           | Create          | Strict YAML parsing via `validator/parsers.js`, DSH `cordis.patch.yml` conflict and preset-collision detection, non-destructive `insert` sequence merge, and deterministic block-YAML serialization.                                                                         |
| `packages/cli/src/core/merge/markdown-merge.util.ts`       | Create          | Idempotent Markdown and YAML-frontmatter MDC non-destructive merge preserving `<!-- BEGIN:... -->` blocks, custom frontmatter keys, and client prose.                                                                                                                        |
| `packages/cli/src/core/merge/agent-collision.util.ts`      | Create          | Syntax and SDD role-marker verification for colliding SDD agent filenames (`.md`, `.agent.md`, `.toml`) so non-SDD client agent collisions raise `ConfigConflictItem`.                                                                                                       |
| `packages/cli/src/core/merge/index.ts`                     | Create          | Barrel re-exporting merge utilities (`core/merge/*` imports only `validator/parsers.js`, `core/managed-blocks.js`, `interfaces/index.js`, `errors/index.js`, and leaf `const/sdd-agents.const.js`—never `const/index.js`—to remain strictly acyclic).                        |
| `packages/cli/src/core/platforms/shared.ts`                | Modify          | Integrate `"merge"` delegation helpers for Markdown/MDC, JSON settings, and colliding SDD agents while preserving `"overwrite"` backward compatibility.                                                                                                                      |
| `packages/cli/src/core/platforms/strategies/*.strategy.ts` | Modify (all 9)  | Implement `mergeContent` and `inspectAuxiliaryFiles` across `agents`, `claude` (including `.claude.json` when present), `codex` (`.codex/config.toml` + `.toml` agents), `gemini`, `opencode`, `dsh` (`package.json` + `cordis.patch.yml`), `junie`, `cursor`, and `github`. |
| `packages/cli/src/core/detect/tree.ts`                     | Modify          | Include `.claude.json` in `collectExistingHarnessFiles` when present on disk.                                                                                                                                                                                                |
| `packages/cli/src/core/planner.ts`                         | Modify          | Default `conflictPolicy` to `"merge"`, compute `"merge"` actions, aggregate `ConfigConflictItem`s across template and auxiliary files, and throw `ConfigConflictError` before returning (`<= 250` lines, `<= 8` functions).                                                  |
| `packages/cli/src/core/installer.ts`                       | Modify          | Write `"merge"` operations alongside `"create"` and `"overwrite"` while skipping `"skip"` and preserving managed-block reporting.                                                                                                                                            |
| `packages/cli/src/cli/args.ts`                             | Modify          | Parse `--merge`, enforce mutual exclusivity among `--merge`, `--overwrite`, and `--skip-existing`, reject `--merge` with `validate`, and update `resolveConflictFlag`.                                                                                                       |
| `packages/cli/src/cli/commands.ts`                         | Modify          | Default `conflictPolicy` to `"merge"` in `executeNonInteractiveCommand`.                                                                                                                                                                                                     |
| `packages/cli/src/cli.ts`                                  | Modify          | Pass `parsed.merge` to `resolveConflictFlag` and catch `ConfigConflictError` cleanly (`exitCode: 1`, `stderr` diagnostics without stack traces).                                                                                                                             |
| `packages/cli/src/ui/steps/resolve-conflicts.ts`           | Modify          | Set `"merge"` as `initialValue` and first option ahead of `"skip"` and `"overwrite"`; return `"merge"` when no conflict candidates exist.                                                                                                                                    |
| `packages/cli/src/ui/report.ts`                            | Modify          | Display `merge` count and `[merge]` tag in `formatPlanSummary`.                                                                                                                                                                                                              |
| `packages/cli/src/index.ts`                                | Modify          | Export `ConfigConflictError` and new merge/conflict interfaces (`ConfigConflictItem`, `ConfigConflictKind`, `PlatformAuxiliaryFilePlan`, `PlatformPreparedContent`).                                                                                                         |
| `packages/cli/README.md`                                   | Modify          | Document `--merge` default conflict policy, per-format non-destructive merge rules, `.claude.json` preservation, custom agent preservation, and `ConfigConflictError`.                                                                                                       |
| `packages/cli/tests/**`                                    | Modify / Create | Update `modularity.test.ts` and `interactive-flow.test.ts`; expand `platform-strategies.test.ts`, `installer-managed-blocks.test.ts`, `cli-commands.test.ts`, and `programmatic-api.test.ts` (or add `tests/client-merge.test.ts`) to cover `R1`–`R19`.                      |

### 2.2 Files Modified in `packages/agent-conf/` and Root Documentation

| Path                                                                     | Action | Responsibility                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/agent-conf/src/validators/platforms/shared.ts`                 | Modify | Update `validateDirectoryMembership` so non-conflicting custom client agent files in `project` mode without `canonicalTemplateRoot` do not trigger `AGENT_UNEXPECTED_FILE`, while still enforcing the 5 SDD agents, rejecting `secure-auditer` / `skill-generator` / subdirectories, and scanning custom agent files via `scanForbiddenReferences`. |
| `packages/agent-conf/src/validators/platforms/dsh-platform.validator.ts` | Modify | In `project` mode without `canonicalTemplateRoot`, allow custom non-SDD Cordis insert entries and custom non-excluded preset IDs without triggering `AGENT_UNEXPECTED_FILE`, while preserving strict checks in `template` and `canonicalTemplateRoot` modes and rejecting excluded presets and skill plugins.                                       |
| `packages/agent-conf/tests/agents-validation.test.ts`                    | Modify | Verify non-conflicting custom client agents and custom Cordis entries pass in `project` mode without `canonicalTemplateRoot`, fail in `template` and `canonicalTemplateRoot` modes, and still fail when referencing skills or excluded agents (`secure-auditer`, `skill-generator`).                                                                |
| `docs/architecture.md` (repo root)                                       | Modify | Document the non-destructive per-platform `PlatformStrategy` merge system (`--merge` default), `ConfigConflictError`, and `project`-mode custom client agent behavior in `@repo/agent-conf`.                                                                                                                                                        |

Note on SOLID modularity bounds: Every source file under `packages/cli/src/` remains `<= 250` lines and `<= 8` module-scope functions, with `src/core/platforms/` keeping its 12 files (`index.ts`, `registry.ts`, `shared.ts`, and 9 `strategies/*.strategy.ts`) and all merge helpers isolated cleanly in `src/core/merge/`.

---

## 3. Per-Platform Non-Destructive Merge Design

### 3.1 Conflict Policy Semantics (`"merge"` vs `"skip"` vs `"overwrite"`)

- **`"create"` (missing target):** Every policy writes the rendered template verbatim.
- **`"skip"` (`--skip-existing`):** Existing files remain untouched on disk (`action: "skip"`).
- **`"overwrite"` (`--overwrite`):** Preserves existing `"overwrite"` behavior (`prepareMarkdownContent` preserving `<!-- BEGIN:... -->` blocks and `mergeJsonSettingsOverwrite` with backward-compatible malformed-JSON fallback).
- **`"merge"` (default when omitted):**
  - **Core and Adapter Files:**
    - In `add` mode: existing core and adapter files remain untouched (`action: "skip"`), creating only missing files.
    - In `init` mode: `AGENTS.md` merges non-destructively (`action: "merge"`, preserving managed blocks and existing client prose); existing `CHECKPOINTS.md`, `docs/*`, `progress/*`, `specs/README.md`, and `feature_list.json` remain untouched (`action: "skip"`) so existing project docs, session logs, and feature backlogs are never clobbered.
  - **Platform Files (`category === "platform"`):** Delegated exclusively to `getPlatformStrategy(platform)` (`mergeContent` + `inspectAuxiliaryFiles`).

### 3.2 Format & Platform Merge Matrix

| Platform   | Target Files                                                                                          | Merge Strategy & Preserved Client Data                                                                                                                                                                                                                                                                                                                                                | Conflict Errors (`ConfigConflictError`)                                                                                                                                                                                                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `agents`   | `.agents/rules/sdd-leader.md`, `.agents/agents/{5 SDD}.md`                                            | Frontmatter + Markdown merge preserving custom frontmatter keys, `<!-- BEGIN:... -->` blocks, and client rules; custom `.agents/agents/*.md` untouched.                                                                                                                                                                                                                               | Malformed frontmatter; `trigger` defined and `!== "always_on"`; non-empty conflict on `description`; colliding SDD agent file with non-SDD content.                                                                                                                                                        |
| `claude`   | `CLAUDE.md`, `.claude/settings.json`, root `.claude.json` (when present), `.claude/agents/{5 SDD}.md` | `CLAUDE.md` ensures leading `@AGENTS.md` + SDD section while preserving managed blocks & client instructions; `.claude/settings.json` deep-merges client keys (`model`, `env`, `permissions.allow`, custom keys) and unions `permissions.deny`; `.claude.json` validated & preserved intact when already present (never created when absent); custom `.claude/agents/*.md` untouched. | Malformed JSON/frontmatter; `.claude/settings.json` or `.claude.json` `agent` present and `!== "leader"`; `permissions` non-object or `permissions.deny` non-string-array; `permissions.allow` explicitly allowing force-push deny rules; colliding SDD agent file with non-SDD content.                   |
| `codex`    | `.codex/config.toml`, `.codex/agents/{5 SDD}.toml`                                                    | Deep-merges `[features]` and `[agents]` defaults while preserving all existing top-level keys, custom tables (`[profiles.*]`, `[mcp_servers.*]`, etc.), arrays, and `max_concurrent_threads_per_session` (`>= 1`); custom `.codex/agents/*.toml` untouched.                                                                                                                           | Malformed TOML; `features.multi_agent` present and `!== true`; `agents.enabled` present and `!== true`; `agents.max_concurrent_threads_per_session` present and invalid (`< 1` or non-integer); colliding SDD `.toml` agent with non-SDD content.                                                          |
| `gemini`   | `GEMINI.md`, `.gemini/settings.json`, `.gemini/agents/{5 SDD}.md`                                     | `GEMINI.md` merges SDD entry + preserved managed blocks & client sections; `.gemini/settings.json` deep-merges client keys (`theme`, `includeDirectories`, MCP) and unions `context.fileName` with `"GEMINI.md"` and `"AGENTS.md"`; custom `.gemini/agents/*.md` untouched.                                                                                                           | Malformed JSON/frontmatter; `context` non-object; `context.fileName` present and not a string array; colliding SDD agent file with non-SDD content.                                                                                                                                                        |
| `opencode` | `.opencode/opencode.json`, `.opencode/agents/{5 SDD}.md`                                              | Deep-merges client keys (`model`, `mcp`, `provider`, etc.) with `$schema` fallback if blank; custom `.opencode/agents/*.md` untouched.                                                                                                                                                                                                                                                | Malformed JSON/frontmatter; `default_agent` present and `!== "leader"`; `$schema` non-string; colliding SDD agent file with non-SDD content.                                                                                                                                                               |
| `dsh`      | `.dsh/package.json`, `.dsh/cordis.patch.yml`                                                          | `.dsh/package.json` deep-merges client keys (`name`, `scripts`, `dependencies`, `dsh.*`) while ensuring `dsh.bundle.patch`; `.dsh/cordis.patch.yml` parses `insert`, keeps all custom Cordis plugins and custom client presets intact, merges `agent-preset-registry` (`config.default: "leader"`), and ensures the 5 SDD presets.                                                    | Malformed JSON or YAML; `dsh.bundle.patch` present resolving outside `./cordis.patch.yml`; `insert` non-array; `agent-preset-registry` `config.default` present and `!== "leader"`; existing Cordis preset with ID in `{leader, spec-author, implementer, reviewer, commiter}` containing non-SDD content. |
| `junie`    | `.junie/config.json`, `.junie/rules/sdd-leader.md`, `.junie/agents/{5 SDD}.md`                        | `.junie/config.json` deep-merges all existing client keys non-destructively; `.junie/rules/sdd-leader.md` merges SDD rule + managed blocks & client prose; custom `.junie/agents/*.md` untouched.                                                                                                                                                                                     | Malformed JSON/frontmatter; colliding SDD agent file with non-SDD content.                                                                                                                                                                                                                                 |
| `cursor`   | `.cursor/rules/sdd-leader.mdc`, `.cursor/agents/{5 SDD}.md`                                           | Frontmatter + `.mdc` body merge preserving custom frontmatter fields (`globs`, etc.), managed blocks, and client prose; custom `.cursor/agents/*.md` untouched.                                                                                                                                                                                                                       | Malformed frontmatter; `alwaysApply` present and `!== true`; non-empty conflict on `description`; colliding SDD agent file with non-SDD content.                                                                                                                                                           |
| `github`   | `.github/copilot-instructions.md`, `.github/agents/{5 SDD}.agent.md`                                  | `.github/copilot-instructions.md` merges SDD instructions + managed blocks & existing client guidance; custom `.github/agents/*.agent.md` and unrelated `.github/workflows/*` untouched.                                                                                                                                                                                              | Malformed frontmatter; colliding SDD `.agent.md` with non-SDD content.                                                                                                                                                                                                                                     |

### 3.3 Non-Destructive Markdown/MDC & SDD Agent Collision Rules

- **Markdown/MDC Entry and Rule Merge (`markdown-merge.util.ts`):**
  1. Normalize line endings (`\r\n` -> `\n`).
  2. When frontmatter is required (`.agents/rules/sdd-leader.md`, `.cursor/rules/sdd-leader.mdc`), parse frontmatter with `parseFrontmatterDocument`, validate required SDD fields, merge custom keys on top of template defaults, and re-serialize frontmatter.
  3. Extract `<!-- BEGIN:... -->` managed blocks from `existingContent`, strip them from `existingRemainder`, and check whether `existingRemainder` already contains the canonical SDD H1 heading (or `@AGENTS.md` + `## Claude Code` for `CLAUDE.md`) and required SDD markers (`leader` + specialist names + `AGENTS.md`).
  4. If already SDD-merged, preserve `existingContent` cleanly (idempotency without duplicating sections). Otherwise combine preserved managed blocks, canonical template body, and `existingRemainder` cleanly separated by `\n\n---\n\n` (keeping `@AGENTS.md` first for `CLAUDE.md` so `validateProjectHarness` passes).
- **Colliding SDD Agent Verification (`agent-collision.util.ts`):**
  1. Parse syntax first (`parseTomlDocument` for Codex `.toml`, `parseFrontmatterDocument` for Markdown agents). Any syntax failure yields `malformed_config`.
  2. If normalized `existingContent === normalizedTemplateContent`, return safely with zero conflict.
  3. Otherwise verify that the existing agent carries SDD markers for that `agent` role (matching `name === agent` where applicable, canonical SDD H1 heading `# Leader Agent` / `# Spec Author Agent` / `# Implementer Agent` / `# Reviewer Agent` / `# Commiter Agent`, and at least one `REQUIRED_OUTPUT_CONTRACTS[agent]` signature). If absent, emit `kind: "agent_collision"` (`ConfigConflictItem`); if present (e.g. earlier SDD template with optional managed blocks), merge cleanly preserving managed blocks.

---

## 4. Public Signatures, Contracts, Types, and CLI Interface

### 4.1 New & Updated Contracts (`packages/cli/src/interfaces/`)

```ts
// src/interfaces/merge.interface.ts
export type ConfigConflictKind =
  "agent_collision" | "malformed_config" | "setting_conflict";

export interface ConfigConflictItem {
  readonly kind: ConfigConflictKind;
  readonly filePath: string;
  readonly platform?: AgentPlatform;
  readonly keyOrSymbol?: string;
  readonly line?: number;
  readonly message: string;
}

export interface PlatformPreparedContent {
  readonly content: string;
  readonly preservesManagedBlocks: boolean;
}

export interface PlatformAuxiliaryContext {
  readonly rootDir: string;
  readonly conflictPolicy: Exclude<ConflictPolicy, "prompt">;
}

export interface PlatformAuxiliaryFilePlan {
  readonly relativePath: string;
  readonly action: "merge" | "skip";
  readonly preservesManagedBlocks: boolean;
  readonly content: string;
}

export interface StructuredParseError {
  readonly message: string;
  readonly line: number;
}

export type StructuredParseResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: StructuredParseError };
```

```ts
// Updates in harness.interface.ts & platforms.interface.ts
export type ConflictPolicy = "prompt" | "merge" | "overwrite" | "skip";
export type PlannedFileAction = "create" | "merge" | "overwrite" | "skip";

export interface HarnessInstallPlan {
  readonly mode: "init" | "add";
  readonly rootDir: string;
  readonly platforms: readonly AgentPlatform[];
  readonly operations: readonly PlannedFileOperation[];
  readonly counts: {
    readonly create: number;
    readonly merge: number;
    readonly overwrite: number;
    readonly skip: number;
  };
}

export interface PlatformContentContext {
  readonly entry: PlatformTemplateEntry;
  readonly templateContent: string;
  readonly action: "create" | "merge" | "overwrite";
  readonly existingContent?: string;
}

export interface PlatformStrategy {
  readonly id: AgentPlatform;
  readonly metadata: PlatformMetadata;
  readonly getTemplateEntries: () => readonly PlatformTemplateEntry[];
  readonly prepareContent: (
    context: PlatformContentContext,
  ) => PlatformPreparedContent;
  readonly mergeContent: (
    context: PlatformContentContext & { readonly existingContent: string },
  ) => PlatformPreparedContent;
  readonly inspectAuxiliaryFiles: (
    context: PlatformAuxiliaryContext,
  ) => readonly PlatformAuxiliaryFilePlan[];
}
```

### 4.2 Public Exports & CLI Flags (`src/index.ts`, `src/cli/args.ts`)

- `packages/cli/src/index.ts` exports `ConfigConflictError` and types `ConfigConflictItem`, `ConfigConflictKind`, `PlatformAuxiliaryFilePlan`, `PlatformPreparedContent` with zero `@repo/agent-conf` imports in `dist/**/*.d.ts`.
- `parseCliArgs` accepts `--merge` (`parsed.merge: boolean`), rejects `--merge` combined with `--overwrite` or `--skip-existing` with `CliUsageError` (`exitCode: 2`), rejects `--merge` on `validate` with `CliUsageError` (`exitCode: 2`), and updates `resolveConflictFlag(merge, overwrite, skipExisting)` to return `"merge" | "overwrite" | "skip" | undefined`.
- `executeNonInteractiveCommand` passes `conflictPolicy: conflictFlag ?? "merge"`.
- `planHarnessInstallation` defaults `conflictPolicy` to `"merge"`.
- `resolveConflictPolicy` defaults `initialValue` to `"merge"`, presents `"merge"` -> `"skip"` -> `"overwrite"` when `conflictCandidates.length > 0`, and returns `"merge"` when `conflictCandidates.length === 0`.

---

## 5. Error Handling and Fail-Fast Conflict Detection

```ts
// src/errors/config-conflict.error.ts
import type { ConfigConflictItem } from "../interfaces/index.js";

export class ConfigConflictError extends Error {
  readonly exitCode = 1 as const;
  readonly conflicts: readonly ConfigConflictItem[];

  constructor(conflicts: readonly ConfigConflictItem[], message?: string) {
    // Concise conflict summary without internal stack traces
  }
}
```

- **Fail-Fast Guarantee:** `planHarnessInstallation` evaluates every candidate file and every platform's `inspectAuxiliaryFiles` result, catching any `ConfigConflictError` thrown by a strategy's `mergeContent` / `prepareContent` / `inspectAuxiliaryFiles` to aggregate all `ConfigConflictItem` entries across all selected platforms. If `conflicts.length > 0`, `planHarnessInstallation` throws `new ConfigConflictError(conflicts)` before returning any plan to `executeHarnessPlan`, guaranteeing **zero directory creations and zero file writes on disk** whenever any conflict exists.
- **CLI Boundary Mapping (`src/cli.ts`):** `runCli` catches `ConfigConflictError` and returns `{ exitCode: 1, stdout: "", stderr: ... }` listing `[kind] filePath(:line) — message` cleanly with zero stack traces.
- **Usage Error Boundary (`src/cli/args.ts`):** Mutually exclusive conflict flags (`--merge` + `--overwrite`, `--merge` + `--skip-existing`) or `validate --merge` throw `CliUsageError` (`exitCode: 2`, zero disk writes).

---

## 6. Discarded Alternatives

1. **Silent Overwrite or Fallback-to-Template on Malformed/Conflicting Configs:**
   - _Discarded approach:_ Extending the existing `"overwrite"` fallback (where malformed JSON fell back to `templateContent` and conflicting `"agent"` / `"default_agent"` / `"dsh.bundle.patch"` keys were silently overwritten) to TOML, YAML, and Markdown.
   - _Technical rationale for rejection:_ Silently overwriting existing client configurations or replacing broken config files destroys user settings without warning and violates AC4. Fail-fast `ConfigConflictError` during `planHarnessInstallation` protects client data with zero disk mutations and actionable file/line diagnostics.
2. **Centralized Switch-Based Merger Inside `planner.ts` Instead of Extending `PlatformStrategy`:**
   - _Discarded approach:_ Putting all JSON/TOML/YAML/Markdown/.claude.json branching inside `core/planner.ts`.
   - _Technical rationale for rejection:_ Centralizing platform-specific rules in `planner.ts` breaks the Open/Closed Principle, bloats `planner.ts` beyond the 250-line and 8-function modularity ceilings enforced by `modularity.test.ts`, and scatters platform ownership away from `core/platforms/strategies/`. Keeping format-level pure utilities in `core/merge/` and delegating per-platform semantics and auxiliary files (such as `.claude.json`) to each `PlatformStrategy` preserves SRP, OCP, and `<= 250`-line / `<= 8`-function limits.
3. **Removing 5-Agent Validation Entirely or Duplicating TOML/YAML Parsers in `packages/cli`:**
   - _Discarded approach:_ Either disabling `<platform>/agents/` directory checks globally in `@repo/agent-conf`, or writing a second independent TOML/YAML parser inside `packages/cli`.
   - _Technical rationale for rejection:_ Disabling agent checks globally would weaken `template` mode, `canonicalTemplateRoot` parity, and forbidden `secure-auditer` / `skill-generator` / skill rejection (violating AC5). Writing duplicate TOML/YAML parsers in `packages/cli` would violate DRY and introduce parser drift relative to `@repo/agent-conf`. Scoping `@repo/agent-conf` custom-agent relaxation strictly to `project` mode without `canonicalTemplateRoot` and wrapping `@repo/agent-conf`'s bundled zero-dependency parsers in `src/validator/parsers.ts` guarantees 100% parser parity, zero new runtime dependencies, and zero `@repo/agent-conf` leakage in `dist/**/*.d.ts`.
