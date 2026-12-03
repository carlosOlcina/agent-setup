# Requirements — `interactive-cli`

> Specification of requirements in **strict English EARS notation** (see `docs/specs.md`).
> Every requirement contains a single normative clause (`SHALL` or `SHALL NOT`), avoids ambiguous modal verbs, and is verifiable through concrete automated tests.

## 1. Public npm Package Configuration and Workspace Boundaries

- **R1:** The system SHALL configure `packages/cli/package.json` as a public ESM npm package with `"private": false`, provisional `"name": "olcina-ia"`, `"bin"` commands `"olcina-ia"` and `"olcina"`, `"publishConfig": { "access": "public" }`, `"engines": { "node": ">=24" }`, `"keywords"`, `"files"` whitelist (`dist`, `README.md`, `LICENSE`), `"exports"`, `packages/cli/README.md` (explicitly documenting the provisional package name and binary names as subject to rename), and `packages/cli/LICENSE`.

- **R2:** The system SHALL declare exclusively `"@clack/prompts"` and `"picocolors"` in `packages/cli/package.json` `"dependencies"`, with zero `"workspace:*"` entries in runtime `"dependencies"`.

- **R3:** The system SHALL keep `packages/agent-conf` (`@repo/agent-conf`) strictly `"private": true`, zero-runtime-dependency, and read-only without adding installation logic or runtime dependencies to `packages/agent-conf`.

- **R4:** WHEN `packages/cli` builds its distribution output (`dist/`), the system SHALL bundle all canonical SDD template files (root entry templates, core harness docs, adapter templates, progress templates, specs index, `feature_list.json`, and all nine dot-free platform folders) and the compiled `@repo/agent-conf` validator logic into `packages/cli/dist/` with zero remaining `"@repo/agent-conf"` import specifiers so the packed npm tarball executes standalone outside the monorepo.

## 2. Interactive English TUI (`@clack/prompts` and `picocolors`)

- **R5:** WHEN the interactive CLI starts in TTY mode without `--yes`, the system SHALL render an English TUI powered by `@clack/prompts` and `picocolors` featuring a styled colored header banner (citing the provisional `olcina-ia` name), visual spinners during detection and generation, a pre-write summary note, and colored validation and completion output.

- **R6:** IF the user cancels any interactive prompt via CTRL+C (`isCancel`), THEN the system SHALL display a clean cancellation message, perform zero subsequent filesystem writes, and exit with status code `1` without stack traces.

- **R7:** WHEN executing interactive setup, the system SHALL prompt for the target repository directory and present a multi-select prompt covering all nine platforms (ten tools: Antigravity/`.agents`, Claude Code, OpenAI Codex, Gemini CLI, OpenCode, DeepSeek Harness, JetBrains Junie, Cursor, and GitHub Copilot) annotated with existing-platform detection hints.

## 3. Project Auto-Detection, Placeholder Resolution, and Generation

- **R8:** WHEN inspecting a target directory, the system SHALL auto-detect project metadata (`name`, `description`, primary stack, package manager, directory tree, existing platforms, existing `AGENTS.md` managed blocks, and verification/format commands) from repository manifests (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, and lockfiles) to prefill interactive prompts and `--yes` defaults.

- **R9:** WHEN rendering adapter templates (`docs/architecture.md`, `docs/conventions.md`, `docs/verification.md`, and `feature_list.json`), the system SHALL resolve all thirty `{{...}}` placeholder keys from interactive user input or auto-detected values (escaping JSON strings safely in `feature_list.json`) so zero unresolved `{{...}}` or `TODO(agent-conf)` markers remain on disk.

- **R10:** IF interactive or programmatic verification command values are empty or match pending validation markers (`pending configuration`, `not configured`, `tbd`, `todo`, `n/a`, `---`), THEN the system SHALL reject the invalid command input before writing `docs/verification.md`.

- **R11:** WHEN generating selected platform configurations into the target directory, the system SHALL write the dot-prefixed platform folders (`.agents/`, `.claude/`, `.codex/`, `.gemini/`, `.opencode/`, `.dsh/`, `.junie/`, `.cursor/`, `.github/`), conditional root entry files (`CLAUDE.md` for `claude`, `GEMINI.md` for `gemini`), and shared core harness files (`AGENTS.md`, `CHECKPOINTS.md`, `docs/*`, `progress/*`, `specs/README.md`, `feature_list.json`) without modifying unrelated files such as `.github/workflows/*`.

## 4. Conflict Handling, Managed Blocks, and Post-Install Validation

- **R12:** WHEN writing or overwriting an existing Markdown file (including `AGENTS.md`) that contains `<!-- BEGIN:<id> -->` to `<!-- END:<id> -->` managed blocks under overwrite conflict resolution, the system SHALL extract and preserve every managed block (such as `turborepo-agent-rules`) alongside the generated harness content.

- **R13:** WHERE `--skip-existing` or skip conflict resolution applies, the system SHALL leave existing target files unmodified on disk while creating only missing harness and platform files.

- **R14:** WHEN installation or platform addition completes without `--no-validate` or `--dry-run`, the system SHALL execute the bundled `project`-mode harness validator against the generated root and active platforms and return exit code `0` on valid harnesses or exit code `1` when validation errors remain.

## 5. Subcommands, Non-Interactive Flags, and Programmatic API

- **R15:** WHEN invoked with subcommands `init`, `add`, or `validate` (defaulting to `init` when no subcommand is given) and CLI flags (`--root`, `--platforms <csv>`, `--yes`, `--overwrite`, `--skip-existing`, `--dry-run`, `--no-validate`, `--json`, `--help`, `--version`), the system SHALL execute each requested command deterministically and emit structured JSON when `--json` is specified.

- **R16:** WHERE `--dry-run` is specified on `init` or `add`, the system SHALL compute and report planned file creations, overwrites, and skips without creating or modifying any files or directories on disk.

- **R17:** IF the CLI receives unknown flags, invalid `--platforms` tokens, mutually exclusive `--overwrite` and `--skip-existing` flags, `add --yes` without `--platforms`, or interactive `init`/`add` in a non-TTY environment without `--yes`, THEN the system SHALL exit with status code `2`, emit an explicit usage error to `stderr` without stack traces, and perform zero filesystem writes.

- **R18:** The system SHALL export a typed programmatic API from `packages/cli` (`initHarness`, `addPlatforms`, `planHarnessInstallation`, `validateProjectHarness`, `detectProjectContext`, `buildDefaultAdapterValues`, `renderTemplateString`, `extractManagedBlocks`, `preserveManagedBlocks`, `formatCliValidationReport`, `runCli`, platform/placeholder constants, and TypeScript types) compiled with declaration files free of external `@repo/agent-conf` type imports.

## 6. Documentation and End-to-End Verification

- **R19:** The system SHALL update root `docs/architecture.md` strictly in English to document `packages/cli` (`olcina-ia`, provisional package name) and its build-time bundling boundary relative to `@repo/agent-conf`.

- **R20:** The system SHALL verify `packages/cli` with automated tests covering interactive TUI prompt orchestration, CTRL+C cancellation, multi-platform generation across all nine platforms, resolution of all `{{...}}` placeholders, managed-block preservation, post-install validation, all subcommands and flags, programmatic API contracts, and standalone `npm pack` tarball execution outside the monorepo while keeping `pnpm lint`, `pnpm check-types`, `pnpm test`, and `pnpm build` green.

## 7. User-Facing Copy Clarity and Architecture Summary Prompt

- **R21:** The system SHALL NOT include redundant "English" or "(English)" qualifiers in interactive prompt labels (such as "Project description" instead of "Project description (English)"), the header banner tagline ("Multi-Platform SDD Harness CLI"), or the CLI `init` help description ("Initialize SDD harness, resolve placeholders, and configure selected platforms (default)").

- **R22:** WHEN a target repository manifest omits a project description, the system SHALL default `PROJECT_DESCRIPTION` to "Project managed with multi-agent Spec Driven Development (SDD) harness." (omitting the redundant "English" qualifier).

- **R23:** The system SHALL resolve `CODE_LANGUAGE` ("English") and `DOCS_LANGUAGE` ("strictly in English") internally inside `buildDefaultAdapterValues` for `docs/conventions.md` compliance without presenting redundant "(English)" prompt qualifiers in the default interactive flow.

- **R24:** WHEN interactive setup configures adapter templates during `init` or during `add` with missing adapter files, the system SHALL prompt for "Architecture summary" immediately after "Project name" and "Project description", prefilled with the stack-aware summary computed from the entered `PROJECT_NAME` and stored in `overrides.PROJECT_ARCHITECTURE_SUMMARY` for `docs/architecture.md`.

- **R25:** IF the interactive "Architecture summary" prompt receives empty or whitespace-only input, THEN the system SHALL reject the input with a validation error message before proceeding.

## 8. SOLID Clean Code Conventions and Modular Architecture

- **R26:** The system SHALL update root `docs/conventions.md` strictly in English with a dedicated SOLID and Clean Code modularity section specifying Single Responsibility per file and function, Open/Closed data-driven registries and strategies, Dependency Inversion via narrow injected interfaces, isolation of exported and shared contract interfaces in a dedicated `interfaces/` directory (`*.interface.ts`), cohesive file targets under 200 lines and well under 8 focused functions per module, and decomposition of multi-responsibility files.

- **R27:** The system SHALL decompose `packages/cli/src/` into focused Single Responsibility modules (extracting shared filesystem helpers into `src/core/fs.util.ts`, splitting `src/core/detect/` (`manifests.ts`, `commands.ts`, `tree.ts`, `index.ts`), `src/core/placeholders/` (`stack-profiles.ts`, `validation.ts`, `render.ts`, `index.ts`), `src/ui/clack-adapter.ts`, `src/ui/steps/` (`select-platforms.ts`, `configure-adapter.ts`, `resolve-conflicts.ts`), and `src/cli/` (`args.ts`, `commands.ts`) alongside concise `src/ui/prompts.ts` and `src/cli.ts` entrypoints) while preserving all `src/index.ts` exports and the `dist/cli.js` binary, bounding every behavioral source file under `packages/cli/src/` to at most 250 lines and every source file to at most 8 functions as verified by an automated modularity test in `packages/cli/tests/`.

- **R28:** The system SHALL abstract all exported and shared domain and boundary contracts of `packages/cli` into `packages/cli/src/interfaces/` (`platforms.interface.ts`, `adapter.interface.ts`, `harness.interface.ts`, `validation.interface.ts`, `tui.interface.ts`, `cli.interface.ts`, and `index.ts`), removing the monolithic `packages/cli/src/types.ts`, disallowing `export interface` declarations inside behavioral modules outside `packages/cli/src/interfaces/`, and keeping all `packages/cli/src/index.ts` public type and interface re-exports intact without `@repo/agent-conf` leakage in `dist/**/*.d.ts` as verified by `packages/cli/tests/modularity.test.ts`.

## 9. Per-Platform Strategy Architecture

- **R29:** The system SHALL implement an Open/Closed per-platform Strategy pattern declaring `PlatformContentContext`, `PlatformStrategy`, and `PlatformInstallStrategyRegistry` typed as `ReadonlyMap<AgentPlatform, PlatformStrategy>` inside `packages/cli/src/interfaces/platforms.interface.ts` alongside `packages/cli/src/core/platforms/` (`shared.ts`, `registry.ts` implementing `createPlatformStrategyRegistry`, `PLATFORM_STRATEGIES` backed by `new Map<AgentPlatform, PlatformStrategy>([...])` mapping each platform identifier such as `"claude"` to its `PlatformStrategy`, and `getPlatformStrategy(platform)` performing `Map.get(platform)` lookup, `index.ts`, and nine dedicated `strategies/<platform>.strategy.ts` modules for `agents`, `claude`, `codex`, `gemini`, `opencode`, `dsh`, `junie`, `cursor`, and `github`), derive `PLATFORM_METADATA`, `PLATFORM_TEMPLATE_FILES`, and `PLATFORM_ENTRY_FILES` in `packages/cli/src/constants.ts` from the `PLATFORM_STRATEGIES` `Map` registry, migrate `packages/cli/src/core/planner.ts` to delegate platform candidate mapping and overwrite content preparation (preserving `<!-- BEGIN:... -->` managed blocks on Markdown files and merging non-conflicting existing JSON settings keys while enforcing required SDD settings on overwrite for `claude`, `gemini`, `opencode`, `junie`, and `dsh`, falling back safely on malformed JSON) through `getPlatformStrategy(platform)`, export `PLATFORM_STRATEGIES`, `createPlatformStrategyRegistry`, `getPlatformStrategy`, `PlatformStrategy`, `PlatformContentContext`, `PlatformInstallStrategyRegistry`, and `PlatformTemplateEntry` from `packages/cli/src/index.ts`, and enforce the strategy architecture, behavior, and `PLATFORM_STRATEGIES instanceof Map` invariant via `packages/cli/tests/platform-strategies.test.ts` and `packages/cli/tests/modularity.test.ts`.

## 10. Dedicated Constants Directory Isolation

- **R30:** The system SHALL isolate all CLI and harness constants into `packages/cli/src/const/` with one dedicated `*.const.ts` file per constant (`package-name.const.ts`, `cli-bin-names.const.ts`, `package-version.const.ts`, `agent-platforms.const.ts`, `sdd-agents.const.ts`, `platform-entry-files.const.ts`, `platform-metadata.const.ts`, `platform-template-files.const.ts`, `adapter-placeholder-keys.const.ts`, `core-invariant-files.const.ts`, `adapter-files.const.ts`, `placeholder-regex.const.ts`, `todo-adapter-regex.const.ts`, `verification-pending-markers.const.ts`, `default-description.const.ts`, and `help-text.const.ts`) plus a `packages/cli/src/const/index.ts` barrel, remove the monolithic `packages/cli/src/constants.ts`, document the `const/*.const.ts` isolation convention in root `docs/conventions.md`, preserve all `packages/cli/src/index.ts` exports with zero circular imports, and enforce `packages/cli/src/const/` isolation in `packages/cli/tests/modularity.test.ts`.

## 11. Dedicated Errors Directory Isolation

- **R31:** The system SHALL isolate all custom error classes into `packages/cli/src/errors/` with one dedicated `*.error.ts` file per error class (`cli-usage.error.ts`, `cli-cancelled.error.ts`, `template-resolution.error.ts`, and `harness-validation.error.ts`) plus a `packages/cli/src/errors/index.ts` barrel, remove the monolithic `packages/cli/src/errors.ts`, document the `errors/*.error.ts` isolation convention in root `docs/conventions.md`, preserve all `packages/cli/src/index.ts` error exports (`CliUsageError`, `CliCancelledError`, `TemplateResolutionError`, and `HarnessValidationError`) with zero circular imports, and enforce `packages/cli/src/errors/` isolation in `packages/cli/tests/modularity.test.ts`.
