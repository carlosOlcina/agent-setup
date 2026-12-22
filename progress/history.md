# Historical Log (Append-Only)

> Whenever a session closes, its summary is appended here.
> Never edit prior entries. Append only at the bottom.

---

## 2026-11-25 — Feature `agent-conf` (`done`)

- **Spec:** `specs/agent-conf/{requirements.md, design.md, tasks.md}` (`R1`–`R20` in strict English EARS; tasks `T1`–`T9` all `[x]`).
- **Delivered:**
  - Created internal workspace package `packages/agent-conf` (`@repo/agent-conf`) with zero runtime dependencies, 11 stack-agnostic English SDD base/adapter templates, 15 pure English SDD agent configurations across dot-free folders (`agents/agents/`, `claude/agents/`, `codex/`), programmatic validation library, and read-only CLI (`agent-conf-validate`).
  - Configured workspace `test` pipeline (`pnpm test`, `turbo.json`, `node --test`) with 6 test suites (28 tests) covering `R1`–`R20`, including `NON_ENGLISH_CONTENT` detection and strict English EARS enforcement (`SHALL` / `SHALL NOT`).
  - Applied English dogfooding at the root of `Olcina-IA` (preserving the Turborepo managed block in `AGENTS.md`, removing excluded agents `secure-auditer` and `skill-generator`, migrating root `docs/` and `feature_list.json` description to English, and verifying canonical parity against `packages/agent-conf`).
- **Review & Sign-off:** `reviewer` issued `APPROVED` (`progress/review_agent-conf.md`), human accepted, and feature transitioned to `"status": "done"` in `feature_list.json`.
- **Reports:** `progress/impl_agent-conf.md`, `progress/review_agent-conf.md`.

## 2026-11-30 — Feature `multi-platform-agent-conf` (`done`)

- **Spec:** `specs/multi-platform-agent-conf/{requirements.md, design.md, tasks.md}` (`R1`–`R21` in strict English EARS; tasks `T1`–`T12` all `[x]`).
- **Delivered:**
  - Expanded `packages/agent-conf` (`@repo/agent-conf`) to all nine dot-free platform configurations covering ten coding-agent tools (`agents/`, `claude/`, `codex/`, `gemini/`, `opencode/`, `dsh/`, `junie/`, `cursor/`, `github/`) plus root entry templates (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `CHECKPOINTS.md`) with exclusively the five pure English SDD agents (`leader`, `spec_author`/`spec-author`, `implementer`, `reviewer`, `commiter`), zero skills, and zero stack coupling.
  - Configured `leader` as the default project agent on every platform via native settings (`claude/settings.json`, `opencode/opencode.json`, `dsh/cordis.patch.yml` `agent-preset-registry`) or always-on rules/root instructions (`agents/rules/sdd-leader.md` + exclusive `mainAgent: true`, `cursor/rules/sdd-leader.mdc`, `junie/rules/sdd-leader.md` + `junie/config.json`, `gemini/settings.json` + `GEMINI.md`, `github/copilot-instructions.md`, `codex/config.toml` + `AGENTS.md`).
  - Extended the zero-runtime-dependency validation library and read-only CLI (`src/parsers/{json,yaml,frontmatter}.ts`, `src/validators/platform-registry.ts`, `src/validators/platforms/*`, `src/cli.ts`) with nested block-YAML and OpenCode V2 object-list parsing, `AGENT_DEFAULT_MISCONFIGURED` enforcement, project-mode platform auto-detection, explicit `platforms` / `--platforms <csv>` filtering, and 9-platform canonical parity verification, backed by 38 passing automated tests across 10 suites.
  - Synchronized full 9-platform dogfooding into the root of `Olcina-IA` (preserving `.agents/skills/` and the Turborepo managed block in `AGENTS.md`) and updated `docs/architecture.md` and `packages/agent-conf/README.md` strictly in English.
- **Review & Sign-off:** `reviewer` issued `APPROVED` (`progress/review_multi-platform-agent-conf.md`), human accepted at Gate 2, and feature transitioned to `"status": "done"` in `feature_list.json`.
- **Reports:** `progress/impl_multi-platform-agent-conf.md`, `progress/review_multi-platform-agent-conf.md`.

## 2026-12-02 — Feature `interactive-cli` (`done`)

- **Spec:** `specs/interactive-cli/{requirements.md, design.md, tasks.md}` (`R1`–`R31` in strict English EARS; tasks `T1`–`T15` all `[x]`).
- **Delivered:**
  - Created public ESM npm package `packages/cli` (provisionally named `olcina-ia` with binaries `olcina-ia` and `olcina`) declaring exclusively `@clack/prompts` and `picocolors` in runtime `dependencies`, while `scripts/build.mjs` bundles canonical SDD templates (`dist/templates/`) and vendored `@repo/agent-conf` validator logic (`dist/vendor/agent-conf/`) with zero remaining `@repo/agent-conf` specifiers and leaves `packages/agent-conf` strictly private, zero-dependency, and read-only.
  - Implemented the interactive English `@clack/prompts` + `picocolors` TUI (header banner, spinners, target directory, 9-platform multi-select with `(detected)` hints, project/adapter configuration including `"Architecture summary"` and command validation, conflict prompt, and CTRL+C cancellation), stack/manifest auto-detection, 30-key `{{...}}` placeholder resolution, Markdown `<!-- BEGIN:... -->` managed-block preservation, deterministic non-interactive subcommands (`init`, `add`, `validate`) and flags (`--root`, `--platforms`, `--yes`, `--overwrite`, `--skip-existing`, `--dry-run`, `--no-validate`, `--json`, `--help`, `--version`), and a typed programmatic API (`src/index.ts`).
  - Enforced SOLID modular decomposition across `packages/cli/src/` with isolated `interfaces/*.interface.ts` contracts, `const/*.const.ts` constants, `errors/*.error.ts` custom errors, shared `core/fs.util.ts`, and a `Map`-backed per-platform Strategy registry (`core/platforms/`) supporting safe JSON settings merges on overwrite, verified by 33 passing automated tests across 9 suites (including `modularity.test.ts`, `platform-strategies.test.ts`, and standalone `pack-standalone.test.ts`) alongside updated `docs/architecture.md` and `docs/conventions.md`.
- **Review & Sign-off:** `reviewer` issued `APPROVED` (`progress/review_interactive-cli.md`), human accepted at Gate 2, and feature transitioned to `"status": "done"` in `feature_list.json`.
- **Reports:** `progress/impl_interactive-cli.md`, `progress/review_interactive-cli.md`.

## 2026-12-03 — Feature `client-config-merge` (`done`)

- **Spec:** `specs/client-config-merge/{requirements.md, design.md, tasks.md}` (`R1`–`R19` in strict English EARS; tasks `T1`–`T10` all `[x]`).
- **Delivered:**
  - Extended `ConflictPolicy`, `PlannedFileAction`, `HarnessInstallPlan.counts`, `parseCliArgs`, `HELP_TEXT`, `resolveConflicts`, and `formatPlanSummary` in `packages/cli` (`olcina-ia`) to support `--merge` (mutually exclusive with `--overwrite` and `--skip-existing`, rejected on `validate` with exit code `2`) and default omitted `conflictPolicy` to non-destructive `"merge"` across `init`, `add`, interactive conflict resolution, and programmatic APIs.
  - Extended `PlatformStrategy` (`mergeContent` and `inspectAuxiliaryFiles`) across all nine platform strategy modules (`agents`, `claude`, `codex`, `gemini`, `opencode`, `dsh`, `junie`, `cursor`, `github`) and created modular merge/collision utilities (`core/merge/*`, `validator/parsers.ts`, `core/plan-paths.util.ts`) to deep-merge JSON, TOML (`.codex/config.toml`), YAML (`.dsh/cordis.patch.yml`), YAML frontmatter, and Markdown/MDC files while preserving existing client keys, custom tables/arrays/presets, `<!-- BEGIN:... -->` managed blocks, custom client agents, `.github/workflows/*`, and existing root `.claude.json` without creating `.claude.json` when absent.
  - Implemented fail-fast pre-write conflict aggregation via `ConfigConflictError` (`errors/config-conflict.error.ts`, mapped to CLI exit code `1` without stack traces) aborting with zero disk mutations on `agent_collision`, `malformed_config`, or `setting_conflict`, and updated `@repo/agent-conf` (`packages/agent-conf/src/validators/platforms/{shared.ts,dsh-platform.validator.ts}`) `project`-mode validation without `canonicalTemplateRoot` to allow non-conflicting custom client agents and Cordis entries while keeping `@repo/agent-conf` private, zero-dependency, and read-only.
  - Verified with `41/41` passing tests across `10` suites in `packages/cli` (including `client-merge.test.ts`, `modularity.test.ts`, `programmatic-api.test.ts`, `cli-commands.test.ts`, `platform-strategies.test.ts`, `installer-managed-blocks.test.ts`, `interactive-flow.test.ts`, and `pack-standalone.test.ts`), updated `packages/agent-conf/tests/agents-validation.test.ts`, updated `docs/architecture.md` and `packages/cli/README.md`, and canonical Olcina-IA validation (`Checked files: 75 | Errors: 0 | Warnings: 0`).
- **Review & Sign-off:** `reviewer` issued `APPROVED` (`progress/review_client-config-merge.md`), human accepted at Gate 2, and feature transitioned to `"status": "done"` in `feature_list.json`.
- **Reports:** `progress/impl_client-config-merge.md`, `progress/review_client-config-merge.md`.

## 2026-12-10 — Feature `fix-agent-conf-crlf-tests` (`done`)

- **Spec:** `specs/fix-agent-conf-crlf-tests/{requirements.md, design.md, tasks.md}` (`R1`–`R8` in strict English EARS; tasks `T1`–`T5` all `[x]`).
- **Delivered:**
  - Updated `packages/agent-conf/tests/helpers.ts` to export `FixtureReplacement`, `normalizeTestLineEndings`, `replaceFixtureText`, and `mutateFixtureFile`, normalize CRLF and CR line endings to LF in `readFixtureFile`, keep `writeFixtureFile` and `snapshotDirectoryTree` verbatim, and throw explicit `Error` instances on empty replacement lists, empty search patterns, missing targets, or no-op replacements.
  - Replaced raw `.replace(...)` fixture mutations in `packages/agent-conf/tests/agents-validation.test.ts` and `packages/agent-conf/tests/project-adapter.test.ts` with `mutateFixtureFile`, and updated `packages/agent-conf/tests/package-templates.test.ts` to read `cursor/rules/sdd-leader.mdc` via `readFixtureFile` and explicitly assert `pkgJson.private === true` alongside zero runtime `dependencies`.
  - Added dedicated line-ending normalization and CRLF/LF regression tests in `packages/agent-conf/tests/agents-validation.test.ts` verifying `readFixtureFile` LF normalization, verbatim `writeFixtureFile` and `snapshotDirectoryTree` behavior, checked replacements across LF/CRLF/CR inputs, explicit `Error` throws on invalid targets without disk writes, and identical `validateHarness` pass/fail outcomes on explicit CRLF and LF disk fixtures for OpenCode V2, DeepSeek Harness, Junie, and GitHub Copilot.
  - Kept `packages/agent-conf/src/**`, static templates, `packages/agent-conf/package.json`, `packages/cli/**`, and `apps/**` untouched while keeping `@repo/agent-conf` private, zero-dependency, and read-only, with passing workspace lint, typecheck, build, tests (`42/42` across `11` suites in `@repo/agent-conf`, `41/41` across `10` suites in `olcina-ia`), and Olcina-IA canonical CLI validation.
- **Review & Sign-off:** `reviewer` issued `APPROVED` (`progress/review_fix-agent-conf-crlf-tests.md`), human accepted at Gate 2, and feature transitioned to `"status": "done"` in `feature_list.json`.
- **Reports:** `progress/impl_fix-agent-conf-crlf-tests.md`, `progress/review_fix-agent-conf-crlf-tests.md`.

## 2026-12-15 — Feature `rename-cli-package` (`done`)

- **Spec:** `specs/rename-cli-package/{requirements.md, design.md, tasks.md}` (`R1`–`R18` in strict English EARS; tasks `T1`–`T8` all `[x]`).
- **Delivered:**
  - Renamed the publishable CLI package in `packages/cli` to `@carlos-olcina/ia@0.1.0` (`publishConfig.access: "public"`, `private: false`, MIT license, exclusive `@clack/prompts` and `picocolors` runtime dependencies) while keeping both exposed binary commands (`olcina-ia` and `olcina`) unchanged, updating `packages/cli/package.json`, `packages/cli/tsconfig.json`, `PACKAGE_NAME`, `CLI_BIN_NAMES` comment, `help-text.const.ts` (direct sibling imports, acyclic), `cli.ts`, `ui/banner.ts`, `ui/prompts.ts`, `scripts/build.mjs` (`Built @carlos-olcina/ia:`), `packages/cli/README.md`, and `docs/architecture.md`, and removing provisional package-name wording while preserving the strictly private, zero-runtime-dependency, read-only `@repo/agent-conf` boundary.
  - Updated all 11 test and helper modules in `packages/cli/tests/` (including `detect-placeholders.test.ts` and `modularity.test.ts`) to import from `"@carlos-olcina/ia"`, tightened `R6`/`R7`/`R9`/`R10` assertions (including `-h` parity, `-v` and exact trailing `\n`, `^`-anchored `init`/`add` text headers, and validation-error outro hint), added a stale active package-name reference guard in `package-contract.test.ts`, and updated `pack-standalone.test.ts` to pack `carlos-olcina-ia-0.1.0.tgz`, unpack into `node_modules/@carlos-olcina/ia`, execute both binaries, and import `"@carlos-olcina/ia"` outside the monorepo.
  - Verified `@carlos-olcina/ia` build (`Built @carlos-olcina/ia: bundled 63 template files across 9 platforms.`), lint/check-types (workspace `5/5` pass), `@carlos-olcina/ia` tests (`42/42` pass across `10` suites), `dogfooding-repo.test.ts` (`3/3` pass with zero `SPEC_*` errors), and `validateHarness` (`valid: true`, `0` errors, `0` warnings). Noted the 3 pre-existing out-of-scope CRLF baseline failures in `@repo/agent-conf` (`packages/agent-conf/tests/agents-validation.test.ts`, `36/39` passing), tracked separately in PR #6 (`feat/fix-agent-conf-crlf-tests`).
- **Review & Sign-off:** `reviewer` issued `APPROVED` in Round 2 (`progress/review_rename-cli-package.md`), human accepted at Gate 2 (acknowledging the pre-existing out-of-scope `@repo/agent-conf` CRLF baseline referenced by PR #6), and feature transitioned to `"status": "done"` in `feature_list.json`.
- **Reports:** `progress/impl_rename-cli-package.md`, `progress/review_rename-cli-package.md`.

## 2026-12-16 — Feature `npx-single-binary` (`done`)

- **Spec:** `specs/npx-single-binary/{requirements.md, design.md, tasks.md}` (`R1`–`R17` in strict English EARS; tasks `T1`–`T9` all `[x]`).
- **Delivered:**
  - Removed the secondary `olcina` binary alias from `packages/cli/package.json` (`bin` set exclusively to `{ "olcina-ia": "./dist/cli.js" }`, singular `description` identifying `binary: olcina-ia`, preserving `name`, `version`, `private: false`, `license: "MIT"`, `publishConfig.access: "public"`, `files`, `exports`, and exclusive `@clack/prompts` / `picocolors` runtime dependencies).
  - Narrowed `CLI_BIN_NAMES` in `packages/cli/src/const/cli-bin-names.const.ts` to `["olcina-ia"] as const` (preserving re-exports in `const/index.ts` and `src/index.ts`), updated `HELP_TEXT` (`Usage:` sole line `npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]`, `Package: @carlos-olcina/ia (binary: olcina-ia)`), and updated both `runInteractiveFlow` outros in `packages/cli/src/ui/prompts.ts` to instruct `` `npx @carlos-olcina/ia validate` ``.
  - Updated `packages/cli/README.md` and `docs/architecture.md` to document `npx @carlos-olcina/ia` as the sole CLI invocation without global install instructions or the removed alias, identifying the single `olcina-ia` binary while keeping `@repo/agent-conf` strictly private, zero-runtime-dependency, read-only, and untouched.
  - Updated all six affected test files (`modularity.test.ts`, `programmatic-api.test.ts`, `cli-commands.test.ts`, `interactive-flow.test.ts`, `package-contract.test.ts` with expanded dynamically constructed stale-alias/bin-key/global-install guards and regex self-assertions, and `pack-standalone.test.ts` with hermetic `npm_config_*`/`PATH` isolation, non-zero unlinked proof, local `node_modules/.bin/` shim verification, and offline `npm exec --offline --no -- @carlos-olcina/ia validate` execution), with `@carlos-olcina/ia` (`42/42` pass) and full workspace verification (`pnpm lint` 5/5, `pnpm check-types` 5/5, `pnpm test` 6/6, `pnpm build` 4/4) all green.
- **Review & Sign-off:** Round 1 `CHANGES_REQUESTED` findings in `pack-standalone.test.ts`, `package-contract.test.ts`, and `progress/impl_npx-single-binary.md` were resolved; `reviewer` issued `APPROVED` in Round 2 (`progress/review_npx-single-binary.md`, independently corroborated with stub isolation probe `UNLINKED_EXIT=1` / `LINKED_EXIT=0`), human accepted at Gate 2, and feature transitioned to `"status": "done"` in `feature_list.json`.
- **Reports:** `progress/impl_npx-single-binary.md`, `progress/review_npx-single-binary.md`.

## 2026-12-16 — Feature `sdd-output-language` (`done`)

- **Spec:** `specs/sdd-output-language/{requirements.md, design.md, tasks.md}`. Requirements R1–R10 are covered and tasks T1–T5 are complete.
- **Delivered:** The interactive CLI offers English by default and Spanish as an alternative. It saves the choice per repository and carries it across platform additions. All nine platform configurations give agents explicit instructions for Spanish output. Validation accepts each feature's recorded EARS grammar and preserves validation for earlier English specs.
- **Migration:** Spanish activation upgrades existing workflow guidance, including previous Gemini and GitHub Copilot entry instructions, while preserving local content. Explicit skip detects conflicts before writes.
- **Verification:** Lint, typecheck, 91 tests, and build passed. Canonical project validation passed across all nine platforms. Standalone package verification covered Spanish installation and validation of mixed English and Spanish specs.
- **Review and acceptance:** The reviewer issued `APPROVED` after the legacy migration correction. The user accepted the implementation and authorized closeout.
- **Reports:** `progress/impl_sdd-output-language.md`, `progress/review_sdd-output-language.md`.

## 2026-12-18 — Feature `documentation-mcp` (`done`)

- **Spec:** `specs/documentation-mcp/{requirements.md, design.md, tasks.md}`. All 18 requirements (R1–R18) have automated traceability and tasks T1–T5 are complete.
- **Delivered:** Responsive documentation at `/docs`, 13 curated guides shared by the website and read-only MCP, client connection examples, and three MCP tools at `/docs/mcp`. Supports modern 2026-07-28 and stateless 2025-era Streamable HTTP clients. Trusted Origin validation and existing Vercel routing are retained.
- **Verification:** Workspace lint, typecheck, test, and build passed. All 13 documentation tests passed, including built Next.js HTTP routing and MCP protocol exchanges. Canonical project validation passed for 90 files with zero errors and warnings.
- **Review and acceptance:** The reviewer issued `APPROVED` after strengthening legacy MCP tool discovery assertions. The user accepted the implementation and authorized closeout.
- **Preview:** The documentation landing page and MCP initialization were verified on the local production preview. No remote deployment was performed.
- **Reports:** `progress/impl_documentation-mcp.md`, `progress/review_documentation-mcp.md`.

## 2026-12-18 — Documentation MCP npm README follow-up

- **Delivered:** Added a prominent coding-agent guide to `packages/cli/README.md`, with direct MCP setup examples for four clients, all three documented MCP tools, user-driven project description and architecture guidance, and interactive CLI installation and validation. The intended public URL is `https://ia.carlosolcina.dev/docs/mcp`; availability remains pending deployment.
- **Verification:** Workspace lint (5/5), typecheck (5/5), test (7/7, including 47 CLI tests and standalone package verification), and build (4/4) passed. Canonical project validation passed for 90 files with zero errors and warnings. Diff check passed.
- **Review:** Reviewer issued `APPROVED`. Documentation-only maintenance within the existing feature PR; the feature remains `done`.

## 2026-12-22 — npm patch release preparation (`0.2.1`)

- **Delivered:** Bumped the CLI manifest and fallback version to `0.2.1`, updated the package contract and standalone tarball expectations, and verified the packed README contains the agent guide and public MCP URL.
- **Public MCP:** Verified HTTPS initialization and discovery of the three expected documentation tools at `https://ia.carlosolcina.dev/docs/mcp`.
- **Verification:** Workspace lint, typecheck, test and build passed. The built CLI reports `v0.2.1`. The reviewer independently verified the actual packed README matches the source byte-for-byte, and canonical project validation passed with 90 checked files and zero errors or warnings.
- **Review and authorization:** Reviewer issued `APPROVED`. The user authorized publication of the patch release. The package is ready for merge and npm publication.
