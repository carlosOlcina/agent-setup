# Design — `interactive-cli`

## 1. Architectural Overview

This feature introduces `packages/cli`, a standalone, publishable public npm CLI and typed programmatic library provisionally named **`olcina-ia`** (exposing binary commands `olcina-ia` and `olcina`, explicitly documented as provisional and likely to change in future releases).

The architecture preserves strict separation between internal canonical authoring and public distribution:

- **`packages/agent-conf` (`@repo/agent-conf`) Remains Internal, Zero-Dependency, and Read-Only:** `@repo/agent-conf` stays `"private": true`, retains zero external runtime dependencies, and receives zero installation/mutation code.
- **Self-Contained Build-Time Bundling in `packages/cli`:** `packages/cli` declares `@repo/agent-conf` only in `devDependencies` (`"workspace:*"`) for monorepo typechecking (`tsc --noEmit`) and Turborepo build ordering (`^build`). Its runtime `"dependencies"` contain **exclusively** `@clack/prompts` and `picocolors`. During `pnpm build`, `packages/cli/scripts/build.mjs` compiles TypeScript with `tsc -p tsconfig.build.json`, bundles all canonical SDD templates from `@repo/agent-conf` into `dist/templates/`, copies the compiled zero-dependency `@repo/agent-conf/dist/**` validator modules into `dist/vendor/agent-conf/`, rewrites `@repo/agent-conf` specifiers in `dist/**` to relative paths inside `dist/vendor/agent-conf/`, and validates `dist/templates/` in `template` mode.
- **Interactive English TUI + Non-Interactive CLI + Typed Programmatic API:** Powered by `@clack/prompts` and `picocolors` with visual polish inspired by `create-vite` and `skills.sh` (colored banner, spinners, multi-select with installed-platform hints, validation-guarded prompts, pre-write notes, CTRL+C cancellation, and colored reports), while providing deterministic non-interactive subcommands (`init`, `add`, `validate`) and exported TypeScript functions/types.

```mermaid
flowchart TD
    subgraph Source["packages/agent-conf (Internal, Private, Zero-Dep, Read-Only)"]
        Templates["Canonical Templates\n9 Dot-Free Platforms + Core + 4 Adapters"]
        ValidatorSrc["Zero-Dep Validator\nvalidateHarness, detectProjectPlatforms, stripManagedBlocks"]
    end

    subgraph Build["packages/cli Build Pipeline (scripts/build.mjs)"]
        TSC["tsc -p tsconfig.build.json -> dist/*.js + dist/*.d.ts"]
        PackAssets["Copy templates -> dist/templates/\nCopy compiled validator -> dist/vendor/agent-conf/\nRewrite @repo/agent-conf imports"]
    end

    subgraph Dist["Published npm Tarball (olcina-ia)"]
        Runtime["Runtime Deps Only: @clack/prompts + picocolors"]
        CLI["dist/cli.js (bins: olcina-ia, olcina)\ninit | add | validate"]
        API["dist/index.js + dist/index.d.ts\nTyped Programmatic API"]
    end

    Templates --> PackAssets
    ValidatorSrc --> PackAssets
    TSC --> PackAssets
    PackAssets --> CLI
    PackAssets --> API
    Runtime --> CLI
```

---

## 2. Affected Files and Package Structure

### 2.1 New Package Directory Tree (`packages/cli/`)

```text
packages/cli/
├── package.json                       # Public manifest (private: false, provisional name "olcina-ia", bins "olcina-ia" & "olcina")
├── README.md                          # English documentation noting provisional package/bin names and full usage
├── LICENSE                            # MIT license text included in npm tarball
├── eslint.config.mjs                  # Extends @repo/eslint-config/base (--max-warnings 0)
├── tsconfig.json                      # Extends @repo/typescript-config/base.json (src, tests, scripts; noEmit)
├── tsconfig.build.json                # Compiles src/ -> dist/ (*.js + *.d.ts)
├── scripts/
│   └── build.mjs                      # Runs tsc, copies templates + @repo/agent-conf/dist, rewrites imports, verifies dist/templates
├── src/
│   ├── index.ts                       # Typed programmatic API exports (re-exporting constants from ./const/index.js, errors from ./errors/index.js, and contracts from ./interfaces/index.js)
│   ├── cli.ts                         # Concise runCli entrypoint, error boundary mapping, and dist/cli.js binary execution wrapper (imports HELP_TEXT from ./const/index.js)
│   ├── cli/
│   │   ├── args.ts                    # --platforms CSV parsing, option parsing, and conflict flag resolution
│   │   └── commands.ts                # init, add, validate command execution and JSON/text output formatting
│   ├── const/                         # Dedicated single-constant directory (one *.const.ts per constant + barrel index.ts; replaces constants.ts)
│   │   ├── index.ts                   # Barrel re-exporting all 16 constants
│   │   ├── package-name.const.ts      # PACKAGE_NAME provisional package name constant
│   │   ├── cli-bin-names.const.ts     # CLI_BIN_NAMES provisional binary names tuple
│   │   ├── package-version.const.ts   # PACKAGE_VERSION reader from ../../package.json with fallback
│   │   ├── agent-platforms.const.ts   # AGENT_PLATFORMS canonical 9-platform tuple
│   │   ├── sdd-agents.const.ts        # SDD_AGENTS canonical 5-agent tuple (imports only ../interfaces/index.js)
│   │   ├── platform-entry-files.const.ts    # PLATFORM_ENTRY_FILES derived from PLATFORM_STRATEGIES (../core/platforms/registry.js)
│   │   ├── platform-metadata.const.ts       # PLATFORM_METADATA derived from PLATFORM_STRATEGIES (../core/platforms/registry.js)
│   │   ├── platform-template-files.const.ts # PLATFORM_TEMPLATE_FILES derived from PLATFORM_STRATEGIES (../core/platforms/registry.js)
│   │   ├── adapter-placeholder-keys.const.ts # ADAPTER_PLACEHOLDER_KEYS canonical 30 placeholder keys
│   │   ├── core-invariant-files.const.ts    # CORE_INVARIANT_FILES base harness paths
│   │   ├── adapter-files.const.ts           # ADAPTER_FILES adapter doc/manifest paths
│   │   ├── placeholder-regex.const.ts       # PLACEHOLDER_REGEX pattern for {{...}} tokens
│   │   ├── todo-adapter-regex.const.ts      # TODO_ADAPTER_REGEX pattern for residual TODO(agent-conf) markers
│   │   ├── verification-pending-markers.const.ts # VERIFICATION_PENDING_MARKERS invalid command regex list
│   │   ├── default-description.const.ts     # DEFAULT_DESCRIPTION fallback project description
│   │   └── help-text.const.ts               # HELP_TEXT CLI usage output (imports sibling package-name and agent-platforms constants)
│   ├── interfaces/                    # Dedicated domain and boundary contract directory (zero @repo/agent-conf leakage)
│   │   ├── index.ts                   # Barrel re-exporting all abstracted interfaces and types across domains
│   │   ├── platforms.interface.ts     # AgentPlatform, SddAgentName, PlatformMetadata, PlatformTemplateEntry, PlatformContentContext, PlatformStrategy, PlatformInstallStrategyRegistry
│   │   ├── adapter.interface.ts       # ProjectStackKind, PackageManagerKind, AdapterPlaceholderKey/Values, ManagedBlock, SuggestedCommands, ProjectDetectionResult, StackDefaultsProfile
│   │   ├── harness.interface.ts       # ConflictPolicy, PlannedFileAction/Operation, HarnessInstallPlan, Plan/Init/Add options, HarnessOperationResult
│   │   ├── validation.interface.ts    # ValidateProjectOptions, ValidationIssue, ValidationSummary, ValidationResult
│   │   ├── tui.interface.ts           # PromptOption, PromptAdapter, InteractiveRunOptions
│   │   └── cli.interface.ts           # CliSubcommand, ParsedCliArgs, CliRuntimeDependencies, CliExecutionResult
│   ├── errors/                        # Dedicated custom error directory (one *.error.ts per error class + barrel index.ts; replaces errors.ts)
│   │   ├── index.ts                   # Barrel re-exporting all 4 custom error classes
│   │   ├── cli-usage.error.ts         # CliUsageError (exitCode: 2)
│   │   ├── cli-cancelled.error.ts     # CliCancelledError (exitCode: 1)
│   │   ├── template-resolution.error.ts # TemplateResolutionError
│   │   └── harness-validation.error.ts  # HarnessValidationError (wraps ValidationResult)
│   ├── core/
│   │   ├── fs.util.ts                 # Shared filesystem predicates and safe readers (isExistingFile, isExistingDirectory, readTextIfFile)
│   │   ├── detect/
│   │   │   ├── index.ts               # Orchestrates detectProjectContext over manifest, command, tree, and platform detectors
│   │   │   ├── manifests.ts           # Reads package.json, pyproject.toml, go.mod, Cargo.toml; detects pm, stack, and project identity (uses DEFAULT_DESCRIPTION from ../../const/index.js)
│   │   │   ├── commands.ts            # Recommends lint, typecheck, test, build, and format commands per stack and package manager
│   │   │   └── tree.ts                # Builds bounded directory tree summaries and collects existing harness file paths
│   │   ├── placeholders/
│   │   │   ├── index.ts               # Exports buildDefaultAdapterValues, renderTemplateString, validateVerificationCommand, validateNonEmptyText
│   │   │   ├── stack-profiles.ts      # Declarative Open/Closed STACK_PROFILES registry keyed by ProjectStackKind
│   │   │   ├── validation.ts          # Validates verification commands and non-empty text boundary inputs
│   │   │   └── render.ts              # Synthesizes all 30 defaults and renders templates safely with JSON escaping and residual checks
│   │   ├── platforms/
│   │   │   ├── index.ts               # Re-exports createPlatformStrategyRegistry, PLATFORM_STRATEGIES, getPlatformStrategy, SDD_AGENTS, and prepareMarkdownContent
│   │   │   ├── registry.ts            # Open/Closed PLATFORM_STRATEGIES ReadonlyMap registry (new Map), createPlatformStrategyRegistry, & getPlatformStrategy lookup across all 9 platforms
│   │   │   ├── shared.ts              # Shared helpers: imports & re-exports SDD_AGENTS directly from ../../const/sdd-agents.const.js, entry builders, Markdown managed-block prep, and safe JSON settings merge
│   │   │   └── strategies/
│   │   │       ├── agents.strategy.ts   # Strategy for Antigravity & universal .agents (.agents/rules & agents)
│   │   │       ├── claude.strategy.ts   # Strategy for Claude Code (CLAUDE.md, .claude/settings.json merge, agents)
│   │   │       ├── codex.strategy.ts    # Strategy for OpenAI Codex (.codex/config.toml & TOML agents)
│   │   │       ├── gemini.strategy.ts   # Strategy for Gemini CLI (GEMINI.md, .gemini/settings.json merge, agents)
│   │   │       ├── opencode.strategy.ts # Strategy for OpenCode V2 (.opencode/opencode.json merge & V2 agents)
│   │   │       ├── dsh.strategy.ts      # Strategy for DeepSeek Harness (.dsh/package.json merge & cordis.patch.yml)
│   │   │       ├── junie.strategy.ts    # Strategy for JetBrains Junie (.junie/config.json merge, rule & agents)
│   │   │       ├── cursor.strategy.ts   # Strategy for Cursor (.cursor/rules/sdd-leader.mdc & agents)
│   │   │       └── github.strategy.ts   # Strategy for GitHub Copilot (.github/copilot-instructions.md & .agent.md files)
│   │   ├── managed-blocks.ts          # Extract and preserve <!-- BEGIN:<id> --> ... <!-- END:<id> --> blocks in Markdown files
│   │   ├── planner.ts                 # Compute deterministic create/overwrite/skip file plans delegating platform work to getPlatformStrategy(platform)
│   │   └── installer.ts               # Execute plans (or dry-run), resolve conflicts, write files, invoke post-install validation
│   ├── validator/
│   │   └── bridge.ts                  # Typed adapter over @repo/agent-conf (rewritten at build time to ../vendor/agent-conf/index.js)
│   └── ui/
│       ├── banner.ts                  # Styled picocolors header banner inspired by create-vite and skills.sh
│       ├── clack-adapter.ts           # createClackPromptAdapter wrapping @clack/prompts plus unwrapPrompt cancellation guard
│       ├── steps/
│       │   ├── select-platforms.ts    # Multi-select platform prompt step annotated with (detected) hints
│       │   ├── configure-adapter.ts   # Data-driven 2-tier project and adapter configuration prompts (including Architecture summary)
│       │   └── resolve-conflicts.ts   # Conflict resolution prompt highlighting preserved managed blocks
│       ├── prompts.ts                 # Concise runInteractiveFlow orchestrator composing banner, spinners, steps, and summary report
│       └── report.ts                  # Colored plan summary, validation issue formatting, and completion outro
└── tests/
    ├── helpers.ts                     # Temp workspace fixtures, scripted PromptAdapter builder, snapshot helpers
    ├── package-contract.test.ts       # Validates package.json metadata, runtime dep isolation, and untouched packages/agent-conf
    ├── detect-placeholders.test.ts    # Auto-detection across Node/Python/Go/Rust/empty repos and all 30 placeholder keys
    ├── installer-managed-blocks.test.ts # Multi-platform writes, conflict policies, Turborepo managed-block preservation, dry-run
    ├── interactive-flow.test.ts       # Scripted @clack/prompts orchestration, existing-platform hints, CTRL+C cancellation
    ├── cli-commands.test.ts           # Subcommands (init, add, validate), flags, exit codes (0, 1, 2), JSON output
    ├── programmatic-api.test.ts       # Typed exports and zero @repo/agent-conf references in dist/*.d.ts
    ├── modularity.test.ts             # Enforces <= 250 lines (behavioral, constant, and error files), <= 8 functions/file, src/interfaces/, src/const/, and src/errors/ isolation, zero circular imports, strategy registry architecture, DRY fs.util reuse, and docs/conventions.md SOLID + const/*.const.ts + errors/*.error.ts rules
    ├── platform-strategies.test.ts    # Tests all 9 platform strategies, PLATFORM_STRATEGIES instanceof Map and .get("claude") lookup, derived constants (via dist/const/index.js), Markdown managed blocks, safe JSON merges, and malformed JSON fallback
    └── pack-standalone.test.ts        # Executes npm pack, unpacks outside monorepo with only runtime deps, runs binaries & API
```

### 2.2 Repository-Wide Files Created or Modified

| Path                                                                                   | Action    | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/cli/package.json`                                                            | Create    | Public npm package metadata (`private: false`, `"olcina-ia"`, `"olcina"`, `publishConfig.access: "public"`, `files`, `engines`, `keywords`, runtime deps `@clack/prompts` and `picocolors` only).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `packages/cli/{README.md,LICENSE,eslint.config.mjs,tsconfig.json,tsconfig.build.json}` | Create    | Documentation (highlighting provisional naming), MIT license, lint, and TypeScript configs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `packages/cli/scripts/build.mjs`                                                       | Create    | Standalone build bundler packaging canonical templates and compiled `@repo/agent-conf` validator into `dist/`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `packages/cli/src/**`                                                                  | Create    | SOLID single-responsibility modules: dedicated `interfaces/` contract directory (`platforms.interface.ts`, `adapter.interface.ts`, `harness.interface.ts`, `validation.interface.ts`, `tui.interface.ts`, `cli.interface.ts`, `index.ts`, replacing monolithic `types.ts`), dedicated `const/` constant directory (`index.ts` barrel plus 16 single-constant `*.const.ts` files replacing monolithic `constants.ts` and moving `DEFAULT_DESCRIPTION` and `HELP_TEXT` out of behavioral modules with zero circular imports), dedicated `errors/` custom error directory (`index.ts` barrel plus 4 single-class `*.error.ts` files: `cli-usage.error.ts`, `cli-cancelled.error.ts`, `template-resolution.error.ts`, `harness-validation.error.ts` replacing monolithic `errors.ts`), shared `core/fs.util.ts`, `core/detect/*`, `core/placeholders/*`, per-platform strategy registry `core/platforms/{shared.ts,registry.ts,index.ts}` + `core/platforms/strategies/*.strategy.ts`, managed-block preservation, strategy-delegating planner/installer, validator bridge, modular TUI (`ui/clack-adapter.ts`, `ui/steps/*`, `ui/prompts.ts`), modular CLI (`cli/*`, `cli.ts`), and preserved programmatic API (`index.ts`). |
| `packages/cli/tests/**`                                                                | Create    | Automated test suite covering `R1`–`R31` including standalone `npm pack` verification, per-platform strategy & derived-constant coverage (`platform-strategies.test.ts` importing `dist/const/index.js`), and SOLID modularity/interface-isolation/`src/const/`-isolation/`src/errors/`-isolation/zero-circular-import enforcement (`modularity.test.ts`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `docs/architecture.md` (repo root)                                                     | Modify    | Document `packages/cli` (`olcina-ia`, provisional name) and its build-time bundling boundary relative to `@repo/agent-conf`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `docs/conventions.md` (repo root)                                                      | Modify    | Add strictly English `## SOLID & Clean Code Modularity` section and naming conventions codifying Single Responsibility, Open/Closed, Dependency Inversion, dedicated `interfaces/` (`*.interface.ts` + `index.ts`), `const/` (`*.const.ts` + `index.ts`), and `errors/` (`*.error.ts` + `index.ts`) isolation, cohesive file targets (under ~200 lines and well under 8 focused functions per file), and module decomposition rules.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `packages/agent-conf/**`                                                               | Unchanged | Strictly read-only and untouched; remains internal (`private: true`) and zero-runtime-dependency.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

---

## 3. Platform Coverage, Placeholder Enumeration, and Conflict Resolution

### 3.1 Nine Platforms (Ten Coding-Agent Tools) Mapping

Every platform selection maps to its canonical dot-free directory in `dist/templates/` and writes strictly its target files in the consumer repository:

| Platform ID | Display Label                              | Target Directory & Entry Files                                                                                            |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `agents`    | Antigravity & Universal `.agents` Standard | `.agents/rules/sdd-leader.md`, `.agents/agents/{leader,spec_author,implementer,reviewer,commiter}.md`                     |
| `claude`    | Claude Code                                | `CLAUDE.md`, `.claude/settings.json`, `.claude/agents/{leader,spec_author,implementer,reviewer,commiter}.md`              |
| `codex`     | OpenAI Codex                               | `.codex/config.toml`, `.codex/agents/{leader,spec_author,implementer,reviewer,commiter}.toml`                             |
| `gemini`    | Gemini CLI                                 | `GEMINI.md`, `.gemini/settings.json`, `.gemini/agents/{leader,spec_author,implementer,reviewer,commiter}.md`              |
| `opencode`  | OpenCode V2                                | `.opencode/opencode.json`, `.opencode/agents/{leader,spec_author,implementer,reviewer,commiter}.md`                       |
| `dsh`       | DeepSeek Harness (Cordis)                  | `.dsh/package.json`, `.dsh/cordis.patch.yml`                                                                              |
| `junie`     | JetBrains Junie                            | `.junie/config.json`, `.junie/rules/sdd-leader.md`, `.junie/agents/{leader,spec_author,implementer,reviewer,commiter}.md` |
| `cursor`    | Cursor                                     | `.cursor/rules/sdd-leader.mdc`, `.cursor/agents/{leader,spec_author,implementer,reviewer,commiter}.md`                    |
| `github`    | GitHub Copilot                             | `.github/copilot-instructions.md`, `.github/agents/{leader,spec_author,implementer,reviewer,commiter}.agent.md`           |

Shared SDD core files installed by `init` (and created when missing during `add`):

- Invariant core files: `AGENTS.md`, `CHECKPOINTS.md`, `docs/specs.md`, `progress/current.md`, `progress/history.md`, `specs/README.md`
- Placeholder-resolved adapter files: `docs/architecture.md`, `docs/conventions.md`, `docs/verification.md`, `feature_list.json`

GitHub Copilot writes exclusively `.github/copilot-instructions.md` and `.github/agents/*.agent.md`, never touching `.github/workflows/` or other files under `.github/`.

### 3.2 Complete Enumeration of All 30 `{{...}}` Placeholder Keys

All four adapter template files in `@repo/agent-conf` contain exactly **30 unique `{{...}}` placeholder keys** across 34 occurrences. Every key is resolved during `init` (and when `add` initializes missing adapter files):

| #   | Placeholder Key                | Template File(s)                                                    | Auto-Detection / Default Resolution Strategy                                                                                                                                                                                                                          |
| --- | ------------------------------ | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `PROJECT_NAME`                 | `docs/architecture.md`, `docs/verification.md`, `feature_list.json` | Read `package.json` `name`, `pyproject.toml` `[project].name`, `Cargo.toml` `[package].name`, `go.mod` module tail, or `path.basename(rootDir)`.                                                                                                                      |
| 2   | `PROJECT_DESCRIPTION`          | `feature_list.json`                                                 | Read manifest `description` or fallback `"Project managed with multi-agent Spec Driven Development (SDD) harness."`.                                                                                                                                                  |
| 3   | `PROJECT_ARCHITECTURE_SUMMARY` | `docs/architecture.md`                                              | Prompt interactively as `"Architecture summary"` (populating `## Project Structure`) prefilled via `buildDefaultAdapterValues(detection, { PROJECT_NAME }).PROJECT_ARCHITECTURE_SUMMARY`, or auto-synthesize in `--yes` mode from detected stack and package manager. |
| 4   | `DIRECTORY_TREE`               | `docs/architecture.md`                                              | Scan top-level and immediate child directories (ignoring `node_modules`, `.git`, `dist`, `.next`, `.turbo`, `target`, `.venv`, `__pycache__`) or fallback `src/\ntests/`.                                                                                             |
| 5   | `TOOLCHAIN_PRINCIPLES`         | `docs/architecture.md`                                              | Derived from detected package manager / build tool (`pnpm` + `turbo`, `npm`, `yarn`, `bun`, `uv`/`pip`, `go`, `cargo`, or generic CLI workflow).                                                                                                                      |
| 6   | `LAYER_BOUNDARIES`             | `docs/architecture.md`                                              | Concise English separation-of-concerns rule tailored to detected stack (domain modules separated from transport/UI/CLI adapters).                                                                                                                                     |
| 7   | `DEPENDENCY_RULES`             | `docs/architecture.md`                                              | Acyclic dependency rule adapted to monorepo or single-package layout.                                                                                                                                                                                                 |
| 8   | `CODE_QUALITY_PRINCIPLES`      | `docs/architecture.md`                                              | Strict typing, explicit error contracts, and static analysis rules matched to detected stack.                                                                                                                                                                         |
| 9   | `ANTI_PATTERN_1`               | `docs/architecture.md`                                              | Stack-aligned anti-pattern (e.g., bypassing static checks or linter rules).                                                                                                                                                                                           |
| 10  | `ANTI_PATTERN_2`               | `docs/architecture.md`                                              | Stack-aligned anti-pattern (e.g., coupling transport/framework code into core domain logic).                                                                                                                                                                          |
| 11  | `CODE_LANGUAGE`                | `docs/conventions.md`                                               | `"English"` by default.                                                                                                                                                                                                                                               |
| 12  | `DOCS_LANGUAGE`                | `docs/conventions.md`                                               | `"strictly in English"` by default (required for `NON_ENGLISH_CONTENT` validation).                                                                                                                                                                                   |
| 13  | `PRIMARY_STACK`                | `docs/conventions.md`                                               | Detected stack label (`"TypeScript / Node.js"`, `"JavaScript / Node.js"`, `"Python 3"`, `"Go"`, `"Rust"`, or `"Project primary stack"`).                                                                                                                              |
| 14  | `FORMAT_COMMAND`               | `docs/conventions.md`                                               | Detected format script (`pnpm format`, `npm run format`, `ruff format .`, `gofmt -w .`, `cargo fmt`, etc.).                                                                                                                                                           |
| 15  | `LINT_COMMAND`                 | `docs/conventions.md`, `docs/verification.md`                       | Detected lint command (`pnpm lint`, `npm run lint`, `ruff check .`, `golangci-lint run`, `cargo clippy -- -D warnings`, or validated fallback).                                                                                                                       |
| 16  | `TYPING_CONVENTIONS`           | `docs/conventions.md`                                               | Stack-aligned strict typing / interface guidance.                                                                                                                                                                                                                     |
| 17  | `MODULE_NAMING_STYLE`          | `docs/conventions.md`                                               | `"kebab-case"`, `"snake_case"`, or `"lowercase package names"`.                                                                                                                                                                                                       |
| 18  | `MODULE_NAMING_EXAMPLE`        | `docs/conventions.md`                                               | `"auth.service.ts"`, `"auth_service.py"`, `"auth.go"`, or `"auth.rs"`.                                                                                                                                                                                                |
| 19  | `UTIL_NAMING_STYLE`            | `docs/conventions.md`                                               | `"kebab-case (*.util.ts)"`, `"snake_case"`, or idiomatic stack utility naming.                                                                                                                                                                                        |
| 20  | `UTIL_NAMING_EXAMPLE`          | `docs/conventions.md`                                               | `"date-format.util.ts"`, `"date_format.py"`, `"format.go"`, or `"format.rs"`.                                                                                                                                                                                         |
| 21  | `TYPE_NAMING_STYLE`            | `docs/conventions.md`                                               | `"PascalCase"`.                                                                                                                                                                                                                                                       |
| 22  | `TYPE_NAMING_EXAMPLE`          | `docs/conventions.md`                                               | `"UserProfile"`.                                                                                                                                                                                                                                                      |
| 23  | `TEST_FILE_PATTERN`            | `docs/conventions.md`                                               | `"*.test.ts"`, `"test_*.py"`, `"*_test.go"`, or `"tests/*.rs"`.                                                                                                                                                                                                       |
| 24  | `TEST_FILE_EXAMPLE`            | `docs/conventions.md`                                               | `"cli.test.ts"`, `"test_cli.py"`, `"cli_test.go"`, or `"tests/cli.rs"`.                                                                                                                                                                                               |
| 25  | `TEST_CASE_EXAMPLE`            | `docs/conventions.md`                                               | `"rejects invalid input with explicit error"`.                                                                                                                                                                                                                        |
| 26  | `PROJECT_ERROR_HANDLING_NOTES` | `docs/conventions.md`                                               | Stack-specific error handling convention without swallowing exceptions.                                                                                                                                                                                               |
| 27  | `TYPECHECK_COMMAND`            | `docs/verification.md`                                              | Detected check-types/compile script (`pnpm check-types`, `npx tsc --noEmit`, `mypy src`, `go vet ./...`, `cargo check`, or validated fallback).                                                                                                                       |
| 28  | `TEST_COMMAND`                 | `docs/verification.md`                                              | Detected test script (`pnpm test`, `npm test`, `node --test`, `pytest`, `go test ./...`, `cargo test`, or validated fallback).                                                                                                                                        |
| 29  | `BUILD_COMMAND`                | `docs/verification.md`                                              | Detected build script (`pnpm build`, `npm run build`, `python -m build`, `go build ./...`, `cargo build`, or validated fallback).                                                                                                                                     |
| 30  | `FINAL_VERIFICATION_COMMAND`   | `docs/verification.md`                                              | Composite command combining active `LINT_COMMAND`, `TYPECHECK_COMMAND`, `TEST_COMMAND`, and `BUILD_COMMAND` with `&&`.                                                                                                                                                |

`feature_list.json` substitution runs through JSON-safe string escaping (`JSON.stringify(value).slice(1, -1)`) so quotes, backslashes, or newlines in `PROJECT_NAME` or `PROJECT_DESCRIPTION` never produce malformed JSON. After rendering any adapter file, `src/core/placeholders/render.ts` scans the output with `PLACEHOLDER_REGEX` and `TODO_ADAPTER_REGEX` and rejects any residual markers.

Internal compliance placeholders `CODE_LANGUAGE` (`"English"`) and `DOCS_LANGUAGE` (`"strictly in English"`) in `docs/conventions.md` remain resolved internally inside `buildDefaultAdapterValues` to satisfy `@repo/agent-conf` `NON_ENGLISH_CONTENT` validation without displaying redundant `(English)` hints or prompt labels in the TUI.

### 3.3 Conflict Resolution and Managed-Block Preservation

When writing a target Markdown file (such as `AGENTS.md`) under `overwrite` policy (either via `--overwrite` or interactive selection):

1. `extractManagedBlocks(existingContent)` scans for every `<!-- BEGIN:<id> -->...<!-- END:<id> -->` block using the same identifier rules as `@repo/agent-conf`'s `stripManagedBlocks`.
2. `preserveManagedBlocks(existingContent, nextContent)` strips any duplicated block IDs if present in `nextContent` and prepends all extracted managed blocks cleanly separated by `\n\n---\n\n` at the top of `nextContent` (matching `Olcina-IA/AGENTS.md` and `docs-adapter.validator.ts` expectations).
3. Under `skip` policy (`--skip-existing` or interactive skip choice), existing files remain untouched on disk and are reported as `skipped`.

---

## 4. Public Signatures, Contracts, Types, and CLI Interface

### 4.1 Abstracted Interfaces and Contracts (`packages/cli/src/interfaces/`)

All exported and shared domain and boundary contracts reside inside `packages/cli/src/interfaces/` (replacing the monolithic `src/types.ts` and eliminating inline `export interface` declarations inside behavioral modules such as `src/ui/prompts.ts`, `src/core/placeholders/stack-profiles.ts`, and `src/cli/args.ts`). Every `*.interface.ts` file is self-contained with zero imports from `@repo/agent-conf`, and `src/interfaces/index.ts` provides a unified barrel re-exporting all contracts. Internal `src/validator/bridge.ts` enforces compile-time structural compatibility against `@repo/agent-conf`.

| Contract File                            | Abstracted Contracts & Domain Scope                                                                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/interfaces/platforms.interface.ts`  | `AgentPlatform`, `SddAgentName`, `PlatformMetadata`, `PlatformTemplateEntry`, `PlatformContentContext`, `PlatformStrategy`, `PlatformInstallStrategyRegistry`                        |
| `src/interfaces/adapter.interface.ts`    | `ProjectStackKind`, `PackageManagerKind`, `AdapterPlaceholderKey`, `AdapterPlaceholderValues`, `ManagedBlock`, `SuggestedCommands`, `ProjectDetectionResult`, `StackDefaultsProfile` |
| `src/interfaces/harness.interface.ts`    | `ConflictPolicy`, `PlannedFileAction`, `PlannedFileOperation`, `HarnessInstallPlan`, `PlanHarnessOptions`, `InitHarnessOptions`, `AddPlatformsOptions`, `HarnessOperationResult`     |
| `src/interfaces/validation.interface.ts` | `ValidateProjectOptions`, `ValidationIssue`, `ValidationSummary`, `ValidationResult`                                                                                                 |
| `src/interfaces/tui.interface.ts`        | `PromptOption`, `PromptAdapter`, `InteractiveRunOptions`                                                                                                                             |
| `src/interfaces/cli.interface.ts`        | `CliSubcommand`, `ParsedCliArgs`, `CliRuntimeDependencies`, `CliExecutionResult`                                                                                                     |
| `src/interfaces/index.ts`                | Re-exports all contracts from the six `*.interface.ts` modules for internal consumers and `src/index.ts`                                                                             |

```ts
// src/interfaces/platforms.interface.ts
export type AgentPlatform =
  | "agents"
  | "claude"
  | "codex"
  | "gemini"
  | "opencode"
  | "dsh"
  | "junie"
  | "cursor"
  | "github";

export type SddAgentName =
  "leader" | "spec_author" | "implementer" | "reviewer" | "commiter";

export interface PlatformMetadata {
  readonly id: AgentPlatform;
  readonly label: string;
  readonly toolsSummary: string;
  readonly projectDir: string;
  readonly entryFile?: string;
}

export interface PlatformTemplateEntry {
  readonly templateRel: string;
  readonly projectRel: string;
}

export interface PlatformContentContext {
  readonly entry: PlatformTemplateEntry;
  readonly templateContent: string;
  readonly action: "create" | "overwrite";
  readonly existingContent?: string;
}

export interface PlatformStrategy {
  readonly id: AgentPlatform;
  readonly metadata: PlatformMetadata;
  readonly getTemplateEntries: () => readonly PlatformTemplateEntry[];
  readonly prepareContent: (context: PlatformContentContext) => {
    readonly content: string;
    readonly preservesManagedBlocks: boolean;
  };
}

export type PlatformInstallStrategyRegistry = ReadonlyMap<
  AgentPlatform,
  PlatformStrategy
>;

// src/interfaces/adapter.interface.ts
export type ProjectStackKind =
  "node-ts" | "node-js" | "python" | "go" | "rust" | "generic";

export type PackageManagerKind = "pnpm" | "yarn" | "bun" | "npm" | "none";

export type AdapterPlaceholderKey =
  | "PROJECT_NAME"
  | "PROJECT_DESCRIPTION"
  | "PROJECT_ARCHITECTURE_SUMMARY"
  | "DIRECTORY_TREE"
  | "TOOLCHAIN_PRINCIPLES"
  | "LAYER_BOUNDARIES"
  | "DEPENDENCY_RULES"
  | "CODE_QUALITY_PRINCIPLES"
  | "ANTI_PATTERN_1"
  | "ANTI_PATTERN_2"
  | "CODE_LANGUAGE"
  | "DOCS_LANGUAGE"
  | "PRIMARY_STACK"
  | "FORMAT_COMMAND"
  | "LINT_COMMAND"
  | "TYPING_CONVENTIONS"
  | "MODULE_NAMING_STYLE"
  | "MODULE_NAMING_EXAMPLE"
  | "UTIL_NAMING_STYLE"
  | "UTIL_NAMING_EXAMPLE"
  | "TYPE_NAMING_STYLE"
  | "TYPE_NAMING_EXAMPLE"
  | "TEST_FILE_PATTERN"
  | "TEST_FILE_EXAMPLE"
  | "TEST_CASE_EXAMPLE"
  | "PROJECT_ERROR_HANDLING_NOTES"
  | "TYPECHECK_COMMAND"
  | "TEST_COMMAND"
  | "BUILD_COMMAND"
  | "FINAL_VERIFICATION_COMMAND";

export type AdapterPlaceholderValues = Readonly<
  Record<AdapterPlaceholderKey, string>
>;

export interface ManagedBlock {
  readonly id: string;
  readonly raw: string;
}

export interface SuggestedCommands {
  readonly lint: string;
  readonly typecheck: string;
  readonly test: string;
  readonly build: string;
  readonly format: string;
}

export interface ProjectDetectionResult {
  readonly rootDir: string;
  readonly stack: ProjectStackKind;
  readonly packageManager: PackageManagerKind;
  readonly projectName: string;
  readonly projectDescription: string;
  readonly directoryTree: string;
  readonly existingPlatforms: readonly AgentPlatform[];
  readonly existingFiles: readonly string[];
  readonly agentsManagedBlocks: readonly ManagedBlock[];
  readonly suggestedCommands: SuggestedCommands;
}

export interface StackDefaultsProfile {
  readonly primaryStack: string;
  readonly architectureSummary: (projectName: string, pm: string) => string;
  readonly toolchainPrinciples: (pm: string) => string;
  readonly layerBoundaries: string;
  readonly dependencyRules: string;
  readonly codeQualityPrinciples: string;
  readonly antiPattern1: string;
  readonly antiPattern2: string;
  readonly typingConventions: string;
  readonly moduleNamingStyle: string;
  readonly moduleNamingExample: string;
  readonly utilNamingStyle: string;
  readonly utilNamingExample: string;
  readonly typeNamingStyle: string;
  readonly typeNamingExample: string;
  readonly testFilePattern: string;
  readonly testFileExample: string;
  readonly testCaseExample: string;
  readonly errorHandlingNotes: string;
}

// src/interfaces/harness.interface.ts
export type ConflictPolicy = "prompt" | "overwrite" | "skip";

export type PlannedFileAction = "create" | "overwrite" | "skip";

export interface PlannedFileOperation {
  readonly relativePath: string;
  readonly action: PlannedFileAction;
  readonly preservesManagedBlocks: boolean;
  readonly category: "core" | "adapter" | "platform";
  readonly platform?: AgentPlatform;
  readonly content: string;
}

export interface HarnessInstallPlan {
  readonly mode: "init" | "add";
  readonly rootDir: string;
  readonly platforms: readonly AgentPlatform[];
  readonly operations: readonly PlannedFileOperation[];
  readonly counts: {
    readonly create: number;
    readonly overwrite: number;
    readonly skip: number;
  };
}

export interface InitHarnessOptions {
  readonly rootDir: string;
  readonly platforms: readonly AgentPlatform[];
  readonly adapterValues?: Partial<AdapterPlaceholderValues>;
  readonly conflictPolicy?: Exclude<ConflictPolicy, "prompt">;
  readonly dryRun?: boolean;
  readonly validate?: boolean;
}

export interface AddPlatformsOptions {
  readonly rootDir: string;
  readonly platforms: readonly AgentPlatform[];
  readonly adapterValues?: Partial<AdapterPlaceholderValues>;
  readonly conflictPolicy?: Exclude<ConflictPolicy, "prompt">;
  readonly dryRun?: boolean;
  readonly validate?: boolean;
}

export interface PlanHarnessOptions {
  readonly mode: "init" | "add";
  readonly rootDir: string;
  readonly platforms: readonly AgentPlatform[];
  readonly adapterValues?: Partial<AdapterPlaceholderValues>;
  readonly conflictPolicy?: Exclude<ConflictPolicy, "prompt">;
  readonly templateRoot?: string;
}

export interface HarnessOperationResult {
  readonly command: "init" | "add";
  readonly dryRun: boolean;
  readonly plan: HarnessInstallPlan;
  readonly writtenFiles: readonly string[];
  readonly skippedFiles: readonly string[];
  readonly preservedManagedBlockFiles: readonly string[];
  readonly validation?: ValidationResult;
}

// src/interfaces/validation.interface.ts
export interface ValidateProjectOptions {
  readonly rootDir: string;
  readonly platforms?: readonly AgentPlatform[];
}

export interface ValidationIssue {
  readonly code: string;
  readonly severity: "error" | "warning";
  readonly message: string;
  readonly filePath: string;
  readonly line?: number;
}

export interface ValidationSummary {
  readonly rootDir: string;
  readonly mode: "template" | "project";
  readonly checkedPlatforms: readonly AgentPlatform[];
  readonly checkedFiles: number;
  readonly errorCount: number;
  readonly warningCount: number;
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ValidationIssue[];
  readonly summary: ValidationSummary;
}

// src/interfaces/tui.interface.ts
export interface PromptOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly hint?: string;
}

export interface PromptAdapter {
  intro(title: string): void;
  outro(message: string): void;
  cancel(message: string): void;
  note(message: string, title?: string): void;
  log: {
    info(message: string): void;
    warn(message: string): void;
    error(message: string): void;
    success(message: string): void;
  };
  spinner(): {
    start(message?: string): void;
    stop(message?: string, code?: number): void;
    message(message?: string): void;
  };
  text(options: {
    readonly message: string;
    readonly placeholder?: string;
    readonly defaultValue?: string;
    readonly initialValue?: string;
    readonly validate?: (
      value: string | undefined,
    ) => string | Error | undefined;
  }): Promise<string | symbol>;
  confirm(options: {
    readonly message: string;
    readonly initialValue?: boolean;
  }): Promise<boolean | symbol>;
  select<T extends string>(options: {
    readonly message: string;
    readonly initialValue?: T;
    readonly options: readonly PromptOption<T>[];
  }): Promise<T | symbol>;
  multiselect<T extends string>(options: {
    readonly message: string;
    readonly initialValues?: readonly T[];
    readonly required?: boolean;
    readonly options: readonly PromptOption<T>[];
  }): Promise<T[] | symbol>;
  isCancel(value: unknown): value is symbol;
}

export interface InteractiveRunOptions {
  readonly mode: "init" | "add";
  readonly initialRootDir: string;
  readonly preselectedPlatforms?: readonly AgentPlatform[];
  readonly conflictPolicyFlag?: Exclude<ConflictPolicy, "prompt">;
  readonly dryRun: boolean;
  readonly validate: boolean;
  readonly color: boolean;
  readonly promptAdapter?: PromptAdapter;
}

// src/interfaces/cli.interface.ts
export type CliSubcommand = "init" | "add" | "validate";

export interface ParsedCliArgs {
  readonly subcommand: CliSubcommand;
  readonly help: boolean;
  readonly version: boolean;
  readonly json: boolean;
  readonly yes: boolean;
  readonly dryRun: boolean;
  readonly validate: boolean;
  readonly overwrite: boolean;
  readonly skipExisting: boolean;
  readonly rootDir: string;
  readonly platforms?: readonly AgentPlatform[];
}

export interface CliRuntimeDependencies {
  readonly cwd?: string;
  readonly isTTY?: boolean;
  readonly promptAdapter?: PromptAdapter;
  readonly color?: boolean;
}

export interface CliExecutionResult {
  readonly exitCode: 0 | 1 | 2;
  readonly stdout: string;
  readonly stderr: string;
}
```

### 4.2 Programmatic API Exports (`packages/cli/src/index.ts`)

`packages/cli/src/index.ts` keeps all public runtime exports intact—re-exporting public constants from `./const/index.js`, custom error classes from `./errors/index.js`, platform strategy helpers from `./core/platforms/index.js`, and public TypeScript contracts from `./interfaces/index.js` without emitting any `@repo/agent-conf` references in `dist/**/*.d.ts`:

```ts
export const PACKAGE_NAME = "olcina-ia"; // Provisional package name subject to rename
export const PACKAGE_VERSION: string;
export const CLI_BIN_NAMES: readonly ["olcina-ia", "olcina"];
export const AGENT_PLATFORMS: readonly AgentPlatform[];
export const SDD_AGENTS: readonly SddAgentName[];
export const PLATFORM_ENTRY_FILES: Readonly<
  Partial<Record<AgentPlatform, string>>
>;
export const ADAPTER_PLACEHOLDER_KEYS: readonly AdapterPlaceholderKey[];
export const PLATFORM_METADATA: Readonly<
  Record<AgentPlatform, PlatformMetadata>
>;
export function createPlatformStrategyRegistry(
  strategies?: readonly PlatformStrategy[],
): PlatformInstallStrategyRegistry;
export const PLATFORM_STRATEGIES: PlatformInstallStrategyRegistry; // Backed by new Map<AgentPlatform, PlatformStrategy>
export function getPlatformStrategy(platform: AgentPlatform): PlatformStrategy;

export type {
  AdapterPlaceholderKey,
  AdapterPlaceholderValues,
  AddPlatformsOptions,
  AgentPlatform,
  CliExecutionResult,
  CliRuntimeDependencies,
  ConflictPolicy,
  HarnessInstallPlan,
  HarnessOperationResult,
  InitHarnessOptions,
  ManagedBlock,
  PlanHarnessOptions,
  PlannedFileAction,
  PlannedFileOperation,
  PlatformContentContext,
  PlatformInstallStrategyRegistry,
  PlatformMetadata,
  PlatformStrategy,
  PlatformTemplateEntry,
  ProjectDetectionResult,
  ProjectStackKind,
  PromptAdapter,
  PromptOption,
  SddAgentName,
  ValidateProjectOptions,
  ValidationIssue,
  ValidationResult,
  ValidationSummary,
} from "./interfaces/index.js";

export function detectProjectContext(rootDir: string): ProjectDetectionResult;
export function buildDefaultAdapterValues(
  detection: ProjectDetectionResult,
  overrides?: Partial<AdapterPlaceholderValues>,
): AdapterPlaceholderValues;
export function renderTemplateString(
  template: string,
  values: AdapterPlaceholderValues,
  options?: { readonly jsonEscape?: boolean },
): string;
export function validateVerificationCommand(
  value: string | undefined,
  label?: string,
): string | undefined;
export function extractManagedBlocks(markdown: string): readonly ManagedBlock[];
export function preserveManagedBlocks(
  existingContent: string | undefined,
  nextContent: string,
): string;
export function planHarnessInstallation(
  options: PlanHarnessOptions,
): HarnessInstallPlan;
export function initHarness(
  options: InitHarnessOptions,
): Promise<HarnessOperationResult>;
export function addPlatforms(
  options: AddPlatformsOptions,
): Promise<HarnessOperationResult>;
export function validateProjectHarness(
  options: ValidateProjectOptions,
): ValidationResult;
export function formatCliValidationReport(
  result: ValidationResult,
  options?: { readonly color?: boolean },
): string;
export function runCli(
  argv: readonly string[],
  deps?: CliRuntimeDependencies,
): Promise<CliExecutionResult>;
```

### 4.3 CLI Interface (`olcina-ia` / `olcina`)

Usage syntax:

```text
olcina-ia [init|add|validate] [target-dir] [options]
olcina    [init|add|validate] [target-dir] [options]
```

Subcommands:

- `init` (default when omitted; CLI help description: `"Initialize SDD harness, resolve placeholders, and configure selected platforms (default)"`): Initialize SDD harness core, resolve all 30 adapter placeholders, install selected platforms, handle conflicts while preserving managed blocks, and validate unless `--no-validate` or `--dry-run`.
- `add`: Add selected platforms to a repository while leaving existing configured adapter/core docs untouched unless missing or `--overwrite` is active. Requires `--platforms` when `--yes` is set.
- `validate`: Strictly read-only project validation wrapper over bundled `@repo/agent-conf` (`validateHarness` in `project` mode), supporting `--root`, `--platforms <csv>`, and `--json`.

Flags:

- `--root <dir>` / `--root=<dir>` (target directory; default `cwd`)
- `--platforms <csv>` / `--platforms=<csv>` (comma-separated subset of `agents,claude,codex,gemini,opencode,dsh,junie,cursor,github`)
- `--yes` / `-y` (accept auto-detected defaults non-interactively)
- `--overwrite` (overwrite existing files while preserving `<!-- BEGIN:... -->`..`<!-- END:... -->` managed blocks)
- `--skip-existing` (leave existing files unmodified)
- `--dry-run` (compute and print plan without touching disk)
- `--no-validate` (skip post-install validation)
- `--json` (machine-readable JSON output for `init`, `add`, and `validate`)
- `--help` / `-h` (print CLI help and exit `0`)
- `--version` / `-v` (print package version and exit `0`)

Exit codes:

- `0`: Success (or `--help` / `--version`, or valid harness in `validate` / post-install check).
- `1`: Post-install or `validate` command failed validation checks, OR user cancelled an interactive prompt via CTRL+C.
- `2`: CLI usage error (unknown flag, invalid `--platforms`, mutually exclusive `--overwrite` + `--skip-existing`, `add --yes` without `--platforms`, or non-TTY interactive `init`/`add` without `--yes`).

### 4.4 TUI Design & Testability (`src/ui/prompts.ts`, `src/ui/clack-adapter.ts`, `src/ui/steps/`)

`PromptAdapter` wraps `@clack/prompts` (`intro`, `outro`, `note`, `cancel`, `text`, `confirm`, `select`, `multiselect`, `spinner`, `isCancel`) in `src/ui/clack-adapter.ts` alongside `picocolors` styling helpers (`src/ui/banner.ts`, `src/ui/report.ts`).

- **Clean User-Facing Copy (`src/ui/banner.ts`, `src/ui/steps/configure-adapter.ts`, `src/const/help-text.const.ts`):** `formatBanner()` renders a `create-vite`/`skills.sh`-style colored header banner (`olcina-ia` provisional badge) with tagline `"Multi-Platform SDD Harness CLI"`, `HELP_TEXT` in `src/const/help-text.const.ts` (re-exported via `src/const/index.ts`) describes `init` as `"Initialize SDD harness, resolve placeholders, and configure selected platforms (default)"`, and interactive prompt labels never append redundant `"(English)"` qualifiers (using `"Project description"` rather than `"Project description (English)"`). Internal `CODE_LANGUAGE` and `DOCS_LANGUAGE` values for `docs/conventions.md` remain populated automatically by `buildDefaultAdapterValues` without prompting with `(English)` hints.
- **Interactive Prompt Flow (`src/ui/prompts.ts` + `src/ui/steps/`):** In live TTY execution, `createClackPromptAdapter()` (`src/ui/clack-adapter.ts`) renders the header banner, uses `spinner` during project detection and disk installation, delegates platform multi-select with `(detected)` hints to `src/ui/steps/select-platforms.ts`, delegates 2-tier adapter configuration (whenever `options.mode === "init"` or any adapter file in `probePlan` has `action === "create"`) to `src/ui/steps/configure-adapter.ts`, and delegates conflict policy selection to `src/ui/steps/resolve-conflicts.ts`:
  1. **Tier 1 (Core Project Info & Verification Commands):** Prompts in sequence for `"Project name"` (stored in `overrides.PROJECT_NAME`), `"Project description"` (stored in `overrides.PROJECT_DESCRIPTION`), `"Architecture summary"` (populating `## Project Structure` in `docs/architecture.md`, prefilled with `buildDefaultAdapterValues(detection, { PROJECT_NAME: overrides.PROJECT_NAME }).PROJECT_ARCHITECTURE_SUMMARY`, validated as non-empty text via `validateNonEmptyText(value, "Architecture summary")`, and stored in `overrides.PROJECT_ARCHITECTURE_SUMMARY`), followed by `"Lint / static analysis command"`, `"Typecheck / compile command"`, `"Automated test command"`, and `"Build command"` (each validated via `validateVerificationCommand`).
  2. **Tier 2 (Optional Advanced Customization):** Prompts via `confirm` (`"Customize stack label, formatting command, and naming conventions?"`) before iterating a declarative descriptor list for `PRIMARY_STACK`, `FORMAT_COMMAND`, `TYPING_CONVENTIONS`, `MODULE_NAMING_STYLE`, `TEST_FILE_PATTERN`, and `PROJECT_ERROR_HANDLING_NOTES`.
- **Plan Preview & Reporting:** Displays a colored `note` summarizing planned file operations, writes files safely, and formats colored validation and completion output.
- **Deterministic Testability:** In automated tests, `runCli(argv, { isTTY: true, promptAdapter: scriptedAdapter })` executes the full interactive prompt state machine deterministically without spawning a fragile PTY.
- **ESLint (`eslint-plugin-turbo`) Hygiene:** `src/` avoids reading undeclared `process.env.*` variables directly; color activation checks `process.stdout.isTTY` / `--json` and delegates terminal color detection to `picocolors`.

### 4.5 Standalone Build Bundling (`packages/cli/scripts/build.mjs`)

1. Clean `packages/cli/dist/`.
2. Execute `tsc -p tsconfig.build.json` to emit `dist/**/*.js` and `dist/**/*.d.ts` (note: `packages/cli/tsconfig.json` maps `"olcina-ia": ["./src/index.ts"]` in `paths` so workspace `pnpm check-types` succeeds before `dist/` exists, while `package.json` `exports["."].types` points to `"./dist/index.d.ts"` for published npm consumers).
3. Locate `@repo/agent-conf` root via `createRequire(import.meta.url).resolve("@repo/agent-conf/package.json")`.
4. Copy canonical SDD templates (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `CHECKPOINTS.md`, `feature_list.json`, `docs/`, `progress/`, `specs/README.md`, and all 9 dot-free platform folders `agents/`, `claude/`, `codex/`, `gemini/`, `opencode/`, `dsh/`, `junie/`, `cursor/`, `github/`) into `dist/templates/`.
5. Copy compiled `@repo/agent-conf/dist/**` into `dist/vendor/agent-conf/`.
6. Rewrite `"@repo/agent-conf"` import specifiers in `dist/**/*.js` to the relative POSIX path targeting `dist/vendor/agent-conf/index.js`, and assert zero occurrences of `"@repo/agent-conf"` remain across `dist/**/*.js` and `dist/**/*.d.ts`.
7. Mark `dist/cli.js` executable (`0o755` on POSIX) and self-validate `dist/templates/` using the vendored validator in `template` mode (`assertValidHarness`).

### 4.6 SOLID Module Boundaries and Cohesion Enforcement

#### Root Conventions Contract (`docs/conventions.md`)

Root `docs/conventions.md` adds a dedicated English section `## SOLID & Clean Code Modularity` and updates `## Naming Conventions` (preserving all required adapter headings and zero unresolved markers) codifying:

- **Single Responsibility Principle (SRP):** Each module owns one cohesive concern, and each function performs one clear responsibility; split multi-concern modules into focused submodules instead of accumulating unrelated helpers.
- **Open/Closed Principle (OCP):** Extend stack profiles, platform registries, and prompt fields via declarative data tables/strategies (`STACK_PROFILES`, `PLATFORM_STRATEGIES`, prompt field descriptors) rather than sprawling conditional chains.
- **Dependency Inversion & Interface Isolation (`interfaces/`):** Depend on narrow injected boundary interfaces (`PromptAdapter`, `CliRuntimeDependencies`, `src/validator/bridge.ts`), and isolate exported and shared domain/boundary interfaces inside a dedicated `interfaces/` directory (`*.interface.ts` plus `index.ts`) instead of maintaining a monolithic `types.ts` or exporting inline interfaces from behavioral modules.
- **Dedicated Constants Isolation (`const/`):** Isolate exported and shared application constants inside a dedicated `const/` directory with one constant per `*.const.ts` module re-exported through a barrel `const/index.ts` instead of maintaining a monolithic `constants.ts` or scattering shared constants across behavioral modules.
- **Dedicated Errors Isolation (`errors/`):** Isolate exported and shared custom error classes inside a dedicated `errors/` directory with one error class per `*.error.ts` module re-exported through a barrel `errors/index.ts` instead of maintaining a monolithic `errors.ts`. Keep sibling `*.error.ts` modules independent of `errors/index.js`.
- **Cohesion & Size Targets:** Target behavioral source files under ~200 lines (hard ceiling `<= 250` lines for all behavioral, constant, and error files, with single-constant `*.const.ts` and single-error `*.error.ts` files typically ~5–40 lines) and well under 8 focused functions per file (`<= 8` functions per file), factoring shared primitives into `*.util.ts` helpers.

#### `packages/cli/src/` Decomposed Module Contracts

All public runtime and type exports in `packages/cli/src/index.ts` and the `dist/cli.js` binary entry (`package.json` `bin`) remain strictly preserved while contracts move into `src/interfaces/`, constants move into `src/const/`, custom errors move into `src/errors/`, and multi-concern source files decompose into focused SRP modules:

| Module                                                      | Single Responsibility & Key Internal/Public Contracts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/interfaces/*.interface.ts` & `src/interfaces/index.ts` | Dedicated domain-scoped contracts (`platforms.interface.ts`, `adapter.interface.ts`, `harness.interface.ts`, `validation.interface.ts`, `tui.interface.ts`, `cli.interface.ts`) plus `index.ts` barrel replacing monolithic `src/types.ts` and inline behavioral-file interface exports.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `src/const/*.const.ts` & `src/const/index.ts`               | Dedicated single-constant directory (~5–40 lines per file) plus `index.ts` barrel replacing monolithic `src/constants.ts`, `DEFAULT_DESCRIPTION` in `core/detect/manifests.ts`, and `HELP_TEXT` in `cli/args.ts`: `package-name.const.ts` (`PACKAGE_NAME`), `cli-bin-names.const.ts` (`CLI_BIN_NAMES`), `package-version.const.ts` (`PACKAGE_VERSION` reading `new URL("../../package.json", import.meta.url)`), `agent-platforms.const.ts` (`AGENT_PLATFORMS`), `sdd-agents.const.ts` (`SDD_AGENTS`), `platform-entry-files.const.ts` (`PLATFORM_ENTRY_FILES`), `platform-metadata.const.ts` (`PLATFORM_METADATA`), `platform-template-files.const.ts` (`PLATFORM_TEMPLATE_FILES`), `adapter-placeholder-keys.const.ts` (`ADAPTER_PLACEHOLDER_KEYS`), `core-invariant-files.const.ts` (`CORE_INVARIANT_FILES`), `adapter-files.const.ts` (`ADAPTER_FILES`), `placeholder-regex.const.ts` (`PLACEHOLDER_REGEX`), `todo-adapter-regex.const.ts` (`TODO_ADAPTER_REGEX`), `verification-pending-markers.const.ts` (`VERIFICATION_PENDING_MARKERS`), `default-description.const.ts` (`DEFAULT_DESCRIPTION`), and `help-text.const.ts` (`HELP_TEXT`). |
| `src/errors/*.error.ts` & `src/errors/index.ts`             | Dedicated single-class error directory (~5–40 lines per file) plus `index.ts` barrel replacing monolithic `src/errors.ts`: `cli-usage.error.ts` (`CliUsageError`), `cli-cancelled.error.ts` (`CliCancelledError`), `template-resolution.error.ts` (`TemplateResolutionError`), and `harness-validation.error.ts` (`HarnessValidationError`, importing `type { ValidationResult }` from `../interfaces/index.js`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `src/index.ts`                                              | Preserves all public programmatic API runtime exports, re-exports public constants from `./const/index.js`, re-exports custom error classes from `./errors/index.js`, re-exports strategy registry helpers from `./core/platforms/index.js`, and re-exports public types/interfaces from `./interfaces/index.js`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `src/core/fs.util.ts`                                       | Shared filesystem predicates and readers (`isExistingFile`, `isExistingDirectory`, `readTextIfFile`) reused by `core/detect/*`, `core/planner.ts`, and `validator/bridge.ts` (zero duplicate file-existence helpers).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/core/platforms/shared.ts`                              | Imports and re-exports `SDD_AGENTS` directly from `../../const/sdd-agents.const.js` (never through `const/index.js`), provides reusable entry-list builders (`buildStandardPlatformEntries`), Markdown `<!-- BEGIN:... -->` managed-block preparation (`prepareMarkdownContent`), and safe JSON deep-merge helpers (`mergeJsonSettingsOverwrite`) with malformed-JSON fallback.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `src/core/platforms/strategies/*.strategy.ts`               | Nine focused Open/Closed `PlatformStrategy` modules (`agents`, `claude`, `codex`, `gemini`, `opencode`, `dsh`, `junie`, `cursor`, `github`), each defining platform metadata, template entry mappings, and overwrite preparation (Markdown managed blocks, TOML/YAML, or JSON merge).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/core/platforms/registry.ts`                            | Exports `createPlatformStrategyRegistry`, `PLATFORM_STRATEGIES: PlatformInstallStrategyRegistry` constructed as `new Map<AgentPlatform, PlatformStrategy>([["agents", agentsStrategy], ["claude", claudeStrategy], ["codex", codexStrategy], ["gemini", geminiStrategy], ["opencode", opencodeStrategy], ["dsh", dshStrategy], ["junie", junieStrategy], ["cursor", cursorStrategy], ["github", githubStrategy]])`, and `getPlatformStrategy(platform: AgentPlatform)` resolving via `PLATFORM_STRATEGIES.get(platform)` (throwing `CliUsageError` imported from `../../errors/index.js` if missing).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/core/platforms/index.ts`                               | Re-exports `createPlatformStrategyRegistry`, `PLATFORM_STRATEGIES`, `getPlatformStrategy`, `SDD_AGENTS`, and `prepareMarkdownContent`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/core/planner.ts`                                       | Imports `ADAPTER_FILES`, `AGENT_PLATFORMS`, and `CORE_INVARIANT_FILES` from `../const/index.js` and `CliUsageError` / `TemplateResolutionError` from `../errors/index.js`; delegates platform candidate discovery (`getPlatformStrategy(platform).getTemplateEntries()`) and platform content preparation (`getPlatformStrategy(candidate.platform).prepareContent(...)`) instead of inline `isMarkdown` or `PLATFORM_TEMPLATE_FILES` switches, while reusing `prepareMarkdownContent` for core/adapter Markdown files.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `src/core/detect/manifests.ts`                              | Parses `package.json`, `pyproject.toml`, `go.mod`, and `Cargo.toml`; detects `PackageManagerKind`, stack (`detectStack`), and project identity using `DEFAULT_DESCRIPTION` imported from `../../const/index.js`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/core/detect/commands.ts`                               | Computes `SuggestedCommands` (`lint`, `typecheck`, `test`, `build`, `format`) via package-manager helpers and static stack command profiles.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `src/core/detect/tree.ts`                                   | Imports `ADAPTER_FILES`, `AGENT_PLATFORMS`, `CORE_INVARIANT_FILES`, and `PLATFORM_TEMPLATE_FILES` from `../../const/index.js`; generates bounded `DIRECTORY_TREE` strings (`buildDirectoryTree`) and gathers existing harness paths (`collectExistingHarnessFiles`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/core/detect/index.ts`                                  | Composes `manifests`, `commands`, `tree`, `detectInstalledPlatforms`, and `extractManagedBlocks` behind `detectProjectContext`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `src/core/placeholders/stack-profiles.ts`                   | Declarative Open/Closed `STACK_PROFILES` registry typed via `StackDefaultsProfile` from `../../interfaces/index.js`, indexed by `ProjectStackKind`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/core/placeholders/validation.ts`                       | Imports `VERIFICATION_PENDING_MARKERS` from `../../const/index.js`; provides boundary validators `validateVerificationCommand(value, label)` and `validateNonEmptyText(value, label)`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/core/placeholders/render.ts`                           | Imports `ADAPTER_PLACEHOLDER_KEYS`, `PLACEHOLDER_REGEX`, and `TODO_ADAPTER_REGEX` from `../../const/index.js` and `TemplateResolutionError` from `../../errors/index.js`; synthesizes all 30 defaults (`buildDefaultAdapterValues`) and renders templates with JSON-escaping and residual placeholder checks (`renderTemplateString`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/core/placeholders/index.ts`                            | Re-exports `buildDefaultAdapterValues`, `renderTemplateString`, `validateVerificationCommand`, and `validateNonEmptyText`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `src/validator/bridge.ts`                                   | Imports `TemplateResolutionError` from `../errors/index.js` and `isExistingDirectory` / `isExistingFile` from `../core/fs.util.js`; wraps `@repo/agent-conf` validation and bundled template lookup behind narrow CLI contracts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/ui/banner.ts`                                          | Imports `PACKAGE_NAME` and `PACKAGE_VERSION` from `../const/index.js`; renders styled header banner.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/ui/report.ts`                                          | Imports `PACKAGE_NAME` and `PLATFORM_METADATA` from `../const/index.js`; formats plan summary, validation report, and CLI output.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `src/ui/clack-adapter.ts`                                   | Imports `CliCancelledError` from `../errors/index.js`; exports `createClackPromptAdapter` (implementing `PromptAdapter` over `@clack/prompts`) and `unwrapPrompt` cancellation guard.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/ui/steps/select-platforms.ts`                          | Imports `AGENT_PLATFORMS` and `PLATFORM_METADATA` from `../../const/index.js`; exports `selectTargetPlatforms` handling preselected platforms or multi-select prompt with `(detected)` hints.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `src/ui/steps/configure-adapter.ts`                         | Exports `configureAdapterOverrides` implementing Tier 1 (`Project name`, `Project description`, `Architecture summary`, and verification commands) plus data-driven Tier 2 prompts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/ui/steps/resolve-conflicts.ts`                         | Exports `resolveConflictPolicy` handling conflict flags or interactive conflict policy selection with managed-block hints.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `src/ui/prompts.ts`                                         | Imports `PACKAGE_NAME` from `../const/index.js`; concise `runInteractiveFlow` orchestrator consuming `InteractiveRunOptions` from `../interfaces/index.js` and composing banner, target directory, detection spinner, step helpers, plan summary note, execution spinner, and completion report.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/cli/args.ts`                                           | Imports `AGENT_PLATFORMS` from `../const/index.js` and `CliUsageError` from `../errors/index.js`; exports `parsePlatformsValue`, `parseCliArgs`, and `resolveConflictFlag` using `CliSubcommand` and `ParsedCliArgs` from `../interfaces/index.js`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/cli/commands.ts`                                       | Exports `executeValidateCommand`, `executeNonInteractiveCommand`, and `executeInteractiveCommand` with JSON/text output formatting.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/cli.ts`                                                | Imports `HELP_TEXT`, `PACKAGE_NAME`, and `PACKAGE_VERSION` from `./const/index.js` and `CliCancelledError` / `CliUsageError` from `./errors/index.js`; concise `runCli` dispatcher, error-to-exit-code boundary (`CliCancelledError` -> `1`, `CliUsageError` -> `2`), and `#!/usr/bin/env node` direct-execution wrapper compiling to `dist/cli.js`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

#### Strategy Registry (`src/core/platforms/registry.ts`), Isolated `src/const/` Modules, and Zero Circular Imports

`src/core/platforms/registry.ts` implements the Open/Closed `Map`-backed registry typed as `PlatformInstallStrategyRegistry` (`ReadonlyMap<AgentPlatform, PlatformStrategy>`):

```ts
export function createPlatformStrategyRegistry(
  strategies?: readonly PlatformStrategy[],
): PlatformInstallStrategyRegistry {
  if (strategies !== undefined) {
    return new Map<AgentPlatform, PlatformStrategy>(
      strategies.map((strategy) => [strategy.id, strategy]),
    );
  }
  return new Map<AgentPlatform, PlatformStrategy>([
    ["agents", agentsStrategy],
    ["claude", claudeStrategy],
    ["codex", codexStrategy],
    ["gemini", geminiStrategy],
    ["opencode", opencodeStrategy],
    ["dsh", dshStrategy],
    ["junie", junieStrategy],
    ["cursor", cursorStrategy],
    ["github", githubStrategy],
  ]);
}

export const PLATFORM_STRATEGIES: PlatformInstallStrategyRegistry =
  createPlatformStrategyRegistry();

export function getPlatformStrategy(platform: AgentPlatform): PlatformStrategy {
  const strategy = PLATFORM_STRATEGIES.get(platform);
  if (strategy === undefined) {
    throw new CliUsageError(
      `Unknown platform "${String(platform)}". Valid platforms: ${Array.from(PLATFORM_STRATEGIES.keys()).join(", ")}.`,
    );
  }
  return strategy;
}
```

The dependency graph between `src/const/` and `src/core/platforms/` remains strictly acyclic (**zero circular imports**):

1. `src/const/sdd-agents.const.ts` imports **only** `type { SddAgentName } from "../interfaces/index.js"` (zero imports from `../core/` or `./index.js`).
2. `src/core/platforms/shared.ts` imports `SDD_AGENTS` directly from `../../const/sdd-agents.const.js` (pointing directly to `src/const/sdd-agents.const.ts` rather than `src/const/index.ts`) and re-exports `SDD_AGENTS`; no file under `src/core/platforms/` ever imports `const/index.js` or any derived platform constant module.
3. `src/const/platform-entry-files.const.ts`, `src/const/platform-metadata.const.ts`, and `src/const/platform-template-files.const.ts` each import `PLATFORM_STRATEGIES` directly from `../core/platforms/registry.js` (never creating a circular dependency back through `src/const/index.ts`), deriving `PLATFORM_ENTRY_FILES`, `PLATFORM_METADATA`, and `PLATFORM_TEMPLATE_FILES` from that single `Map` source of truth.
4. `src/const/help-text.const.ts` imports `PACKAGE_NAME` from `./package-name.const.js` and `AGENT_PLATFORMS` from `./agent-platforms.const.js` directly (never importing `./index.js`), and `src/const/package-version.const.ts` reads `new URL("../../package.json", import.meta.url)` so version lookup resolves `packages/cli/package.json` from `dist/const/package-version.const.js`.
5. `src/const/index.ts` acts exclusively as a pure barrel re-exporting all 16 constants for `src/index.ts`, `src/cli.ts`, `src/cli/args.ts`, `src/core/detect/*`, `src/core/placeholders/*`, `src/core/planner.ts`, and `src/ui/*`.
6. Each `src/errors/*.error.ts` module remains independent of `errors/index.js` (`harness-validation.error.ts` imports only `type { ValidationResult }` from `../interfaces/index.js`), while `src/errors/index.ts` acts exclusively as a pure barrel re-exporting `CliUsageError`, `CliCancelledError`, `TemplateResolutionError`, and `HarnessValidationError` for `src/index.ts`, `src/cli.ts`, `src/cli/args.ts`, `src/core/planner.ts`, `src/core/placeholders/render.ts`, `src/core/platforms/registry.ts`, `src/ui/clack-adapter.ts`, and `src/validator/bridge.ts`.

#### Per-Platform Overwrite Preparation & JSON Merge Behavior

Delegating `prepareContent(context)` to each strategy in `src/core/platforms/strategies/*.strategy.ts` isolates platform-specific overwrite rules behind `PlatformStrategy`:

- **Markdown & `.mdc` Strategies (`agents`, `claude`, `gemini`, `opencode`, `junie`, `cursor`, `github`):** Non-JSON `.md` / `.mdc` files run through `prepareMarkdownContent(context)` in `src/core/platforms/shared.ts`, preserving every `<!-- BEGIN:<id> -->...<!-- END:<id> -->` managed block on `overwrite` (and setting `preservesManagedBlocks: true`) while emitting canonical templates on `create`.
- **TOML & YAML Strategies (`codex`, `dsh` `.dsh/cordis.patch.yml`):** Emit canonical template content verbatim with `preservesManagedBlocks: false`.
- **Safe JSON Settings Merge on `overwrite` (`claude`, `gemini`, `opencode`, `junie`, `dsh`):** When `action === "overwrite"` and `existingContent` parses to a plain JSON object (`Record<string, unknown>`), `mergeJsonSettingsOverwrite` recursively merges non-conflicting user keys with the canonical template defaults and runs a per-platform normalizer enforcing required SDD keys so `@repo/agent-conf` validation passes without discarding user customizations:
  - `claude` (`.claude/settings.json`): preserves unrelated keys (e.g., `model`, `env`, `permissions.allow`, custom `permissions.deny` rules) while enforcing `"agent": "leader"`, preserving/defaulting `"$schema"`, and retaining required `"permissions.deny"` rules (`"Bash(git push --force*)"`, `"Bash(git push -f*)"`).
  - `gemini` (`.gemini/settings.json`): preserves unrelated keys (e.g., `theme`, `context.includeDirectories`, extra `context.fileName` entries) while enforcing `context.fileName` includes both `"GEMINI.md"` and `"AGENTS.md"`.
  - `opencode` (`.opencode/opencode.json`): preserves unrelated keys (e.g., `model`, `provider`, `mcp`) while enforcing `"default_agent": "leader"` and non-empty `"$schema"`.
  - `junie` (`.junie/config.json`): preserves valid existing JSON object settings cleanly alongside `{}` defaults.
  - `dsh` (`.dsh/package.json`): preserves unrelated keys (e.g., `scripts`, `dependencies`) while enforcing non-empty `"name"` and `"dsh.bundle.patch": "./cordis.patch.yml"`.
  - **Malformed JSON Fallback:** If `existingContent` is missing, invalid JSON, or parses to an array/primitive/`null`, the helper falls back cleanly to canonical `templateContent` without throwing.

#### Automated Modularity Enforcement (`packages/cli/tests/modularity.test.ts`)

`packages/cli/tests/modularity.test.ts` parses every `.ts` file under `packages/cli/src/` using the TypeScript compiler API and verifies:

1. **Line-Count Budget:** Every behavioral, constant, and error `.ts` source file under `packages/cli/src/` (including `src/const/index.ts`, all sixteen `src/const/*.const.ts` files, `src/errors/index.ts`, all four `src/errors/*.error.ts` files—each ~5–40 lines—`core/platforms/shared.ts`, `core/platforms/registry.ts`, `core/platforms/index.ts`, and all nine `core/platforms/strategies/*.strategy.ts` files) contains `<= 250` lines (explicitly excluding only multi-entry interface schemas `src/interfaces/*.ts` and declarative stack profile table `src/core/placeholders/stack-profiles.ts`).
2. **Function-Count Budget:** Every `.ts` file under `packages/cli/src/` (including every behavioral, constant, and error file) declares at most `8` top-level/module-scope functions (`<= 8`), and `src/interfaces/*.ts`, `src/const/index.ts`, and `src/errors/index.ts` modules declare `0` functions.
3. **Interface Directory Isolation:** Monolithic `src/types.ts` has been removed; `src/interfaces/` exists containing `index.ts` and all six domain `*.interface.ts` modules (`platforms.interface.ts`, `adapter.interface.ts`, `harness.interface.ts`, `validation.interface.ts`, `tui.interface.ts`, `cli.interface.ts`, with `platforms.interface.ts` defining `PlatformContentContext`, `PlatformStrategy`, and `PlatformInstallStrategyRegistry` typed as `ReadonlyMap<AgentPlatform, PlatformStrategy>`); zero `export interface` declarations exist in any `.ts` file under `packages/cli/src/` outside `packages/cli/src/interfaces/`; and `src/index.ts` preserves all public type/interface exports (including `createPlatformStrategyRegistry`, `PLATFORM_STRATEGIES`, and `getPlatformStrategy`) without `@repo/agent-conf` leakage in `dist/**/*.d.ts`.
4. **Dedicated `src/const/` and `src/errors/` Isolation, Zero Circular Imports, Strategy Registry & DRY Integrity:**
   - Monolithic `src/constants.ts`, `src/types.ts`, `src/errors.ts`, `src/core/detect.ts`, and `src/core/placeholders.ts` no longer exist (`fs.existsSync(...) === false`); `DEFAULT_DESCRIPTION` is removed from `src/core/detect/manifests.ts` and `HELP_TEXT` is removed from `src/cli/args.ts` (both imported from `src/const/`).
   - `src/const/index.ts` and all sixteen `*.const.ts` files (`package-name.const.ts`, `cli-bin-names.const.ts`, `package-version.const.ts`, `agent-platforms.const.ts`, `sdd-agents.const.ts`, `platform-entry-files.const.ts`, `platform-metadata.const.ts`, `platform-template-files.const.ts`, `adapter-placeholder-keys.const.ts`, `core-invariant-files.const.ts`, `adapter-files.const.ts`, `placeholder-regex.const.ts`, `todo-adapter-regex.const.ts`, `verification-pending-markers.const.ts`, `default-description.const.ts`, `help-text.const.ts`) exist.
   - `src/errors/index.ts` and all four `*.error.ts` files (`cli-usage.error.ts`, `cli-cancelled.error.ts`, `template-resolution.error.ts`, `harness-validation.error.ts`) exist; no `*.error.ts` module imports `errors/index.js`; `src/errors/index.ts` re-exports `CliUsageError`, `CliCancelledError`, `TemplateResolutionError`, and `HarnessValidationError`; `src/index.ts` re-exports all four error classes from `./errors/index.js`; and internal consumers import from `errors/index.js`.
   - Zero circular imports exist across `packages/cli/src/`: `src/const/sdd-agents.const.ts` imports only from `../interfaces/index.js`; no file under `src/core/platforms/` imports from `constants.js`, `const/index.js`, or `const/platform-*.const.js` (`core/platforms/shared.ts` imports `SDD_AGENTS` directly from `../../const/sdd-agents.const.js`); `platform-entry-files.const.ts`, `platform-metadata.const.ts`, and `platform-template-files.const.ts` import `PLATFORM_STRATEGIES` from `../core/platforms/registry.js`; and no `*.const.ts` module imports `./index.js`.
   - All decomposed SRP modules, `src/core/fs.util.ts`, and `src/core/platforms/` (`shared.ts`, `registry.ts` backed by `new Map<AgentPlatform, PlatformStrategy>`, `index.ts`, and all nine `strategies/*.strategy.ts`) exist; `PLATFORM_STRATEGIES instanceof Map` holds; `core/planner.ts` delegates to `getPlatformStrategy(platform)` without inline `PLATFORM_TEMPLATE_FILES` or `isMarkdown` branches; `core/detect/*`, `core/planner.ts`, and `validator/bridge.ts` reuse `core/fs.util.ts` instead of duplicating `isExistingFile`/`isExistingDirectory`; `src/index.ts` preserves all public constant exports via `./const/index.js`; and root `docs/conventions.md` contains the English `## SOLID & Clean Code Modularity` section and `## Naming Conventions` documenting `interfaces/` (`*.interface.ts`), `const/` (`*.const.ts` + `const/index.ts`), and `errors/` (`*.error.ts` + `errors/index.ts`) isolation conventions.

---

## 5. Error and Exception Handling

- **`CliUsageError` (`exitCode: 2`, zero disk writes):** Thrown during CLI argument parsing on unknown options, missing option values, conflicting positional directory and `--root`, invalid `--platforms` values, mutually exclusive `--overwrite` and `--skip-existing`, `add --yes` without `--platforms`, or non-TTY execution of `init`/`add` without `--yes`. Formatted cleanly to `stderr` with usage hints and zero stack traces.
- **`CliCancelledError` (`exitCode: 1`, zero disk writes after cancellation):** Raised when any `@clack/prompts` prompt returns a cancel symbol (`isCancel(val)`), invoking `prompts.cancel("Operation cancelled.")` and halting immediately before any disk writes.
- **`TemplateResolutionError`:** Raised if any rendered template leaves unresolved `{{...}}` or `TODO(agent-conf)` markers, if any verification command (`LINT_COMMAND`, `TYPECHECK_COMMAND`, `TEST_COMMAND`, `BUILD_COMMAND`) is empty or matches pending markers (`pending configuration`, `not configured`, `tbd`, `todo`, `n/a`, `---`), if `feature_list.json` fails JSON parsing after rendering, or if any resolved output path attempts to escape `rootDir` (path traversal guard).
- **`HarnessValidationError`:** Exposed by the programmatic API when strict validation fails (`ValidationResult.valid === false`), carrying the structured `ValidationResult`.
- **Filesystem Safety:** All target paths are resolved and verified to remain strictly inside `path.resolve(rootDir)` before creating parent directories or writing files. In `--dry-run` mode, no `mkdirSync`/`writeFileSync` calls are executed.

---

## 6. Discarded Alternatives

### Alternative 1 — Making `@repo/agent-conf` Public and Adding `olcina-ia` as a Runtime `workspace:*` Dependency

- **Description:** Publish `@repo/agent-conf` directly to npm (or expose it in `packages/cli/package.json` `dependencies`) and have `packages/cli` import templates and validators from `@repo/agent-conf` at runtime.
- **Reason for Rejection:** Violates the core architectural boundary that keeps `@repo/agent-conf` strictly internal (`private: true`), zero-runtime-dependency, and read-only, while adding unnecessary dual-package npm release coordination. Bundling canonical templates and compiled validator logic into `packages/cli/dist/` at build time keeps `@repo/agent-conf` private and read-only while producing a single self-contained npm tarball (`olcina-ia`) whose runtime dependencies are strictly `@clack/prompts` and `picocolors`.

### Alternative 2 — Using a Third-Party Bundler (`esbuild` / `tsup`) Instead of `tsc` + Node Asset Script

- **Description:** Introduce `esbuild` or `tsup` as a new `devDependency` to bundle `packages/cli` and `@repo/agent-conf` into a single minified entry file.
- **Reason for Rejection:** `packages/cli` already relies on `tsc -p tsconfig.build.json` (`typescript@7.0.2`) to emit clean `.d.ts` declaration files for its typed programmatic API, and `@repo/agent-conf` already compiles to zero-dependency NodeNext ESM `.js` files. Using `tsc` paired with a ~120-line pure-Node `scripts/build.mjs` avoids adding an extra native binary bundler dependency, preserves readable ESM modules and `.d.ts` maps, and cleanly copies `dist/templates/` alongside `dist/vendor/agent-conf/`.

### Alternative 3 — Asking 30 Sequential Prompts or Coupling Interactive Tests to Real PTY Emulation

- **Description:** Prompt sequentially for all 30 `{{...}}` placeholders in interactive mode, and test interactive flows exclusively through pseudo-terminal (`node-pty`) spawning.
- **Reason for Rejection:** Thirty mandatory prompts create severe setup friction compared to `create-vite` / `skills.sh` UX, and native `node-pty` compilation is brittle across Windows and Linux CI environments. Grouping interactive setup into core project metadata + validated verification commands with an optional detailed-customization confirm (backed by smart stack auto-detection for all 30 keys) and injecting a typed `PromptAdapter` over `@clack/prompts` yields fast interactive ergonomics plus deterministic cross-platform tests, complemented by standalone `npm pack` subprocess tests.

### Alternative 4 — Retaining Monolithic Multi-Concern Source Files Without Automated Modularity Bounds

- **Description:** Keep `src/core/detect.ts`, `src/core/placeholders.ts`, `src/ui/prompts.ts`, and `src/cli.ts` as ~500-line multi-responsibility files with duplicated `isExistingFile` / `hasFile` helpers, relying solely on manual code review rather than updating `docs/conventions.md` and enforcing modularity limits via tests.
- **Reason for Rejection:** Mixing manifest parsing, command inference, directory scanning, prompt rendering, and CLI argument handling inside ~500-line files violates Single Responsibility, hides duplicated utilities across `detect`, `planner`, and `validator/bridge`, and causes future platform or template changes to bloat orchestrators further. Decomposing into small SRP submodules (`core/fs.util.ts`, `core/detect/*`, `core/placeholders/*`, `ui/clack-adapter.ts`, `ui/steps/*`, `cli/*`), codifying SOLID & Clean Code targets in `docs/conventions.md`, and enforcing <= 250 lines (behavioral modules) and <= 8 functions per file via `tests/modularity.test.ts` prevents structural drift while preserving every public export and `dist/cli.js` binary behavior.

### Alternative 5 — Keeping Monolithic `src/types.ts` Plus Inline Interface Exports in Behavioral Modules

- **Description:** Retain a single monolithic `packages/cli/src/types.ts` file for public contracts while leaving `export interface` declarations scattered inside behavioral files (`InteractiveRunOptions` in `src/ui/prompts.ts`, `StackDefaultsProfile` in `src/core/placeholders/stack-profiles.ts`, `ParsedCliArgs` in `src/cli/args.ts`).
- **Reason for Rejection:** A single `types.ts` file grows unboundedly across unrelated domains (platforms, placeholders, harness planning, validation, TUI, and CLI), violating Interface Segregation, while inline `export interface` declarations inside behavioral modules force internal steps, tests, and consumers to couple directly to concrete behavioral files for type signatures. Abstracting all domain and boundary contracts into `packages/cli/src/interfaces/*.interface.ts` with a barrel `index.ts` (and enforcing zero `export interface` declarations outside `src/interfaces/` via `tests/modularity.test.ts`) guarantees clean domain separation, discoverability, and zero `@repo/agent-conf` leakage in `dist/**/*.d.ts`.

### Alternative 6 — Centralizing All Platform Mappings in `constants.ts` and Inline Switches in `planner.ts`

- **Description:** Keep static `PLATFORM_TEMPLATE_FILES` and `PLATFORM_METADATA` literals inside `src/constants.ts` alongside conditional `isMarkdown` / per-platform `switch` branches inside `src/core/planner.ts` for Markdown managed blocks and JSON settings merges.
- **Reason for Rejection:** Encoding per-platform file layouts and overwrite content policies (Markdown managed-block preservation, TOML/YAML handling, and safe JSON settings merging for `claude`, `gemini`, `opencode`, `junie`, and `dsh`) inside `constants.ts` and `planner.ts` couples the core planner to every platform detail, violates the Open/Closed Principle, and increases module complexity as platforms evolve. Decomposing platform behavior into a `ReadonlyMap`-backed Registry + Strategy architecture (`src/core/platforms/registry.ts` using `new Map<AgentPlatform, PlatformStrategy>([...])`, `src/core/platforms/shared.ts`, and nine tiny `src/core/platforms/strategies/<platform>.strategy.ts` modules) keeps every strategy cohesive, Open/Closed, and comfortably under the `<= 250` lines and `<= 8` functions per file ceilings while shrinking `planner.ts`.

### Alternative 7 — Keeping Monolithic `src/constants.ts` and Inline Constants in Behavioral Modules

- **Description:** Retain a single monolithic `packages/cli/src/constants.ts` file alongside constants defined inside behavioral modules (`DEFAULT_DESCRIPTION` in `src/core/detect/manifests.ts`, `HELP_TEXT` in `src/cli/args.ts`, and `SDD_AGENTS` in `src/core/platforms/shared.ts`), rather than isolating every constant into `packages/cli/src/const/*.const.ts` plus a barrel `src/const/index.ts`.
- **Reason for Rejection:** Mixing package metadata, agent/platform definitions, derived strategy maps, placeholder keys, regexes, and CLI usage text inside a single `constants.ts` (while scattering `DEFAULT_DESCRIPTION` and `HELP_TEXT` inside behavioral files) blurs module boundaries and creates circular-import pressure between `constants.ts` and `core/platforms/`. Isolating one constant per ~5–40 line `*.const.ts` module inside `src/const/` behind a pure barrel `src/const/index.ts` mirrors `src/interfaces/*.interface.ts`, preserves a strictly acyclic dependency DAG (`core/platforms/shared.ts` imports `SDD_AGENTS` directly from `../../const/sdd-agents.const.js` while `platform-*.const.ts` imports `PLATFORM_STRATEGIES` from `../core/platforms/registry.js`), and guarantees every behavioral and constant file satisfies `<= 250` lines and `<= 8` functions without declarative exclusions for constants.

### Alternative 8 — Keeping Monolithic `src/errors.ts` Instead of Isolating Custom Errors in `src/errors/*.error.ts`

- **Description:** Retain a single monolithic `packages/cli/src/errors.ts` file defining `CliUsageError`, `CliCancelledError`, `TemplateResolutionError`, and `HarnessValidationError` instead of isolating each custom error class into `packages/cli/src/errors/*.error.ts` behind a barrel `src/errors/index.ts`.
- **Reason for Rejection:** Bundling all four error classes across distinct concerns (CLI parsing, TUI cancellation, template/path resolution, and harness validation) inside one `errors.ts` breaks symmetry with `interfaces/*.interface.ts` and `const/*.const.ts` and couples independent error classes to `HarnessValidationError`'s `ValidationResult` import. Isolating one custom error class per `*.error.ts` module inside `src/errors/` behind a pure barrel `src/errors/index.ts` preserves zero circular imports, keeps every error file cohesive (`<= 250` lines and `<= 8` functions), and enables automated enforcement via `tests/modularity.test.ts`.
