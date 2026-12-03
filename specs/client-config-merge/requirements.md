# Requirements — `client-config-merge`

> Specification of requirements in **strict English EARS notation** (see `docs/specs.md`).
> Every requirement contains a single normative clause (`SHALL` or `SHALL NOT`), avoids ambiguous modal verbs, and is verifiable through concrete automated tests.

## 1. Conflict Policy, CLI Options, and Default Merge Behavior

- **R1:** The system SHALL extend `ConflictPolicy` in `packages/cli/src/interfaces/harness.interface.ts` with `"merge"` and extend `PlannedFileAction` and `HarnessInstallPlan.counts` with `"merge"`.

- **R2:** WHEN executing `init` or `add` via CLI flags, the system SHALL accept `--merge` as a mutually exclusive conflict-policy option alongside `--overwrite` and `--skip-existing` while keeping `--skip-existing` and `--overwrite` operational.

- **R3:** IF the CLI receives `--merge` combined with `--overwrite` or `--skip-existing`, or receives `--merge` with the `validate` subcommand, THEN the system SHALL exit with status code `2`, emit a usage error to `stderr` without stack traces, and perform zero filesystem writes.

- **R4:** WHEN `conflictPolicy` is omitted in `initHarness`, `addPlatforms`, `planHarnessInstallation`, non-interactive CLI `init` or `add`, or interactive conflict resolution while existing platform or configuration files are present, the system SHALL default to the non-destructive `"merge"` conflict policy.

- **R5:** WHEN interactive conflict resolution prompts the user on existing files, the system SHALL present `"merge"` as the default initial choice ahead of `"skip"` and `"overwrite"` while keeping all three conflict policies selectable.

## 2. Per-Platform Strategy Extension and Ownership

- **R6:** The system SHALL extend `PlatformStrategy` in `packages/cli/src/interfaces/platforms.interface.ts` and all nine platform strategy modules in `packages/cli/src/core/platforms/strategies/` so each strategy owns non-destructive merging and auxiliary client-file inspection for its platform directory and entry or configuration files.

- **R7:** WHEN planning or executing a `"merge"` operation for the `"claude"` platform while a root `.claude.json` file exists on disk, the system SHALL inspect and preserve `.claude.json` non-destructively via `claudeStrategy` without creating `.claude.json` when absent.

## 3. Non-Destructive Multi-Format Merging and Client File Preservation

- **R8:** WHEN merging existing JSON configuration files (`.claude/settings.json`, root `.claude.json` when present, `.gemini/settings.json`, `.opencode/opencode.json`, `.dsh/package.json`, and `.junie/config.json`), the system SHALL deep-merge required SDD defaults while preserving all non-conflicting existing client keys, nested objects, and array entries.

- **R9:** WHEN merging an existing `.codex/config.toml` file, the system SHALL parse and deep-merge required SDD tables and keys (`features.multi_agent`, `agents.enabled`, and `agents.max_concurrent_threads_per_session >= 1`) while preserving all existing client keys, custom tables, and arrays as valid TOML.

- **R10:** WHEN merging an existing `.dsh/cordis.patch.yml` file, the system SHALL parse and merge the SDD `agent-preset-registry` default and five SDD presets while preserving all non-conflicting custom Cordis plugins and custom client presets in valid YAML.

- **R11:** WHEN merging existing Markdown or MDC entry and rule files (`AGENTS.md` in `init` mode, `CLAUDE.md`, `GEMINI.md`, `.agents/rules/sdd-leader.md`, `.junie/rules/sdd-leader.md`, `.cursor/rules/sdd-leader.mdc`, and `.github/copilot-instructions.md`), the system SHALL preserve existing `<!-- BEGIN:... -->` managed blocks, non-conflicting frontmatter fields, and existing client Markdown content idempotently while ensuring required SDD entry instructions are present.

- **R12:** WHILE executing `init` or `add` under `"merge"` conflict resolution, the system SHALL leave unrelated repository files (such as `.github/workflows/*`) and non-conflicting custom client agent files in `.<platform>/agents/` unmodified on disk, and in `add` mode leave existing core and adapter files unmodified.

## 4. Fail-Fast Conflict Detection and `ConfigConflictError`

- **R13:** The system SHALL export `ConfigConflictError` from `packages/cli/src/errors/config-conflict.error.ts`, `packages/cli/src/errors/index.ts`, and `packages/cli/src/index.ts` with structured `ConfigConflictItem` metadata and map `ConfigConflictError` in `runCli` to exit code `1` with clean conflict diagnostics on `stderr` and zero stack traces.

- **R14:** IF an existing client agent file in `.<platform>/agents/` or an existing DeepSeek Harness Cordis preset in `.dsh/cordis.patch.yml` collides with one of the five SDD agent or preset identifiers while containing non-SDD content during `"merge"`, THEN the system SHALL abort during planning with `ConfigConflictError` before performing any filesystem writes.

- **R15:** IF an existing configuration, rule, or colliding agent file contains malformed or unparseable JSON, TOML, YAML, or YAML frontmatter during `"merge"`, THEN the system SHALL abort during planning with `ConfigConflictError` before performing any filesystem writes instead of falling back to overwrite.

- **R16:** IF an existing configuration key conflicts with a required SDD setting value (such as non-`"leader"` default agent, disabled Codex multi-agent flags, mismatched DSH bundle patch path, or invalid rule activation flag) during `"merge"`, THEN the system SHALL abort during planning with `ConfigConflictError` before performing any filesystem writes without silently overwriting client settings.

## 5. `@repo/agent-conf` Project-Mode Validation for Custom Client Agents

- **R17:** WHERE `validateHarness` or `agent-conf-validate` executes in `"project"` mode without `canonicalTemplateRoot`, the system SHALL permit non-conflicting custom client agent files under `.<platform>/agents/` and custom entries or presets in `.dsh/cordis.patch.yml` without emitting `AGENT_UNEXPECTED_FILE` while preserving strict five-agent checks in `"template"` mode and `canonicalTemplateRoot` mode, enforcing all five SDD agents, and rejecting excluded agents (`secure-auditer`, `skill-generator`) and skill references.

## 6. Modularity, Documentation, and Verification

- **R18:** The system SHALL preserve all SOLID modularity invariants enforced by `packages/cli/tests/modularity.test.ts` (at most 250 lines per behavioral, constant, and error module, at most 8 functions per file, isolated `interfaces/*.interface.ts`, `const/*.const.ts`, and `errors/*.error.ts` directories, zero circular imports, zero `@repo/agent-conf` leakage in `dist/**/*.d.ts`, and private zero-dependency read-only `packages/agent-conf`) while updating `docs/architecture.md`, `packages/cli/README.md`, and `HELP_TEXT`.

- **R19:** The system SHALL verify `client-config-merge` with automated tests covering all nine platform merges, root `.claude.json` preservation, TOML, YAML, JSON, and Markdown/MDC merges, custom client agent validation in `packages/agent-conf`, all fail-fast `ConfigConflictError` paths asserting zero filesystem mutations, CLI `--merge` and interactive conflict prompts, and full lint, check-types, build, and test verification.
