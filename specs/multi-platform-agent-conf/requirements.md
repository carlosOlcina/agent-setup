# Requirements — `multi-platform-agent-conf`

> Specification of requirements in **strict English EARS notation** (see `docs/specs.md`).
> Every requirement contains a single normative clause (`SHALL` or `SHALL NOT`), avoids ambiguous modal verbs, and is verifiable through concrete automated tests.

## 1. Multi-Platform Package Layout and Root Entry Templates

- **R1:** The system SHALL organize all nine dot-free platform configuration directories inside `packages/agent-conf` at `agents/`, `claude/`, `codex/`, `gemini/`, `opencode/`, `dsh/`, `junie/`, `cursor/`, and `github/`, unifying Antigravity and the universal `.agents` standard under `agents/`.

- **R2:** The system SHALL provide root instruction entry templates at `packages/agent-conf/AGENTS.md`, `packages/agent-conf/CLAUDE.md`, and `packages/agent-conf/GEMINI.md` documenting all nine platform directories and establishing `leader` as the default SDD workflow orchestrator.

- **R3:** The system SHALL include exclusively the five pure SDD workflow agents (`leader`, `spec_author`, `implementer`, `reviewer`, and `commiter`) across all nine platforms in `packages/agent-conf` using each platform's required file naming and identifiers (`agents/agents/*.md`, `claude/agents/*.md`, `codex/agents/*.toml`, `gemini/agents/*.md`, `opencode/agents/*.md`, `junie/agents/*.md`, `cursor/agents/*.md`, `github/agents/*.agent.md`, and hyphenated Cordis preset IDs `leader`, `spec-author`, `implementer`, `reviewer`, and `commiter` in `dsh/cordis.patch.yml`).

- **R4:** The system SHALL NOT include non-English prose, target-stack coupling (`Olcina-IA`, Turborepo, `turbo.json`, pnpm, Next.js, React, TypeScript, ESLint, Prettier, Vercel, or `@repo/`), skill directories, skill plugins, `secure-auditer`, or `skill-generator` references in any platform configuration, default-agent rule, root entry template, or agent prompt inside `packages/agent-conf`.

## 2. Default Project Agent (`leader`) and Cross-Platform Parity

- **R5:** The system SHALL configure `leader` as the native default agent in `claude/settings.json` (`"agent": "leader"`), `opencode/opencode.json` (`"$schema"` and `"default_agent": "leader"`), and `dsh/cordis.patch.yml` (overriding `@deepseek-ai/dsh-agent-preset-registry` with `config.default: leader`).

- **R6:** The system SHALL configure `leader` as the default always-on orchestrator via dedicated rule files in `agents/rules/sdd-leader.md` (`trigger: always_on`, paired with `mainAgent: true` exclusively on `agents/agents/leader.md` and `mainAgent: false` on the other four agents), `cursor/rules/sdd-leader.mdc` (`alwaysApply: true`), and `junie/rules/sdd-leader.md` (paired with valid JSON `junie/config.json` and without adding a `junie/AGENTS.md` override).

- **R7:** The system SHALL configure default `leader` orchestration through root context and instruction files for Gemini CLI (`gemini/settings.json` setting `context.fileName` to include both `"GEMINI.md"` and `"AGENTS.md"`, paired with `GEMINI.md`), GitHub Copilot (`github/copilot-instructions.md`), and OpenAI Codex (`codex/config.toml` enabling multi-agent execution alongside root `AGENTS.md`).

- **R8:** The system SHALL maintain cross-platform parity of the top-level `# ` heading, ordered `## ` section headings, and required output contracts (`spec_ready -> specs/<name>/`, `blocked -> progress/spec_<name>.md`, `done -> progress/impl_<name>.md`, `blocked -> progress/impl_<name>.md`, `APPROVED -> progress/review_<name>.md`, `CHANGES_REQUESTED -> progress/review_<name>.md`, `pr -> progress/pr_<name>.md`, and `blocked -> progress/pr_<name>.md`) for all five SDD agents across all nine platforms.

## 3. Zero-Dependency Parsers and Per-Platform Validation Contracts

- **R9:** The system SHALL maintain zero external runtime dependencies in `packages/agent-conf` while parsing JSON configuration files, TOML files, YAML frontmatter (including OpenCode V2 permission object lists), and nested block YAML documents (`dsh/cordis.patch.yml` with multiline literal blocks).

- **R10:** IF any platform JSON config, TOML file, YAML frontmatter, or DeepSeek Harness Cordis YAML patch contains malformed syntax, THEN the system SHALL report an `AGENT_INVALID_SYNTAX` validation error with file path and line number without throwing an uncaught exception.

- **R11:** IF any active platform fails its native default-agent or always-on `leader` orchestration contract (`claude/settings.json`, `opencode/opencode.json`, `dsh/cordis.patch.yml`, `agents/rules/sdd-leader.md` and `mainAgent` exclusivity, `cursor/rules/sdd-leader.mdc`, `junie/rules/sdd-leader.md` and `junie/config.json`, `gemini/settings.json` and `GEMINI.md`, `github/copilot-instructions.md`, or `AGENTS.md`), THEN the system SHALL report an `AGENT_DEFAULT_MISCONFIGURED` validation error identifying the affected file.

- **R12:** WHEN OpenCode V2 agent files are validated, the system SHALL reject deprecated V1 frontmatter keys (`tools`, `permission`, `maxSteps`, `disable`, `prompt`) with `AGENT_INVALID_CONTRACT`, verify `mode` (`primary` for `leader`, `subagent` for the other four), and enforce V2 `permissions` object lists (`skill` denied on all five agents, `leader` allowing exclusively the four SDD subagents, `spec_author` denying `shell` and `subagent`, `implementer` denying `subagent`, and `reviewer`/`commiter` denying wildcard `edit` outside their respective `progress/` report glob and denying `subagent`) with `AGENT_ROLE_TOOL_VIOLATION`.

- **R13:** WHEN DeepSeek Harness bundles (`dsh/package.json` and `dsh/cordis.patch.yml`) are validated, the system SHALL verify valid `dsh.bundle.patch` linkage, strictly hyphenated preset IDs (`^[a-z0-9-]+$`) matching exclusively the five SDD presets, required `@deepseek-ai/dsh-persona` (`config.prefix`) and `@deepseek-ai/dsh-agent-instructions` plugins, rejection of skill plugins (`@deepseek-ai/dsh-skill-filesystem`, `@deepseek-ai/dsh-tool-skill`) via `AGENT_FORBIDDEN_REFERENCE`, and role-scoped tool plugin restrictions (`leader` including subagent tools, `spec-author` omitting shell and subagent tools, `implementer` omitting subagent tools, and `reviewer`/`commiter` setting `edit: false` on `@deepseek-ai/dsh-tool-fs` and omitting subagent tools) via `AGENT_ROLE_TOOL_VIOLATION`.

- **R14:** WHEN Antigravity, Claude Code, OpenAI Codex, Gemini CLI, JetBrains Junie, Cursor, or GitHub Copilot agent definitions are validated, the system SHALL enforce platform-specific metadata contracts and role-based tool restrictions (forbidding shell execution in `spec_author`, forbidding file-edit tools in `reviewer` and `commiter`, restricting subagent delegation to `leader`, forbidding `readonly: true` in Cursor, and enforcing `user-invocable: true` and `disable-model-invocation: false` in GitHub Copilot `.agent.md` files).

- **R15:** IF any active platform configuration, rule file, root entry file, or agent prompt contains residual non-English prose or forbidden skill or excluded-agent references (including `.gemini/skills`, `.opencode/skills`, `.dsh/skills`, `.junie/skills`, `.cursor/skills`, `.github/skills`, `@deepseek-ai/dsh-skill-filesystem`, or `@deepseek-ai/dsh-tool-skill`), THEN the system SHALL report `NON_ENGLISH_CONTENT` or `AGENT_FORBIDDEN_REFERENCE` with file path and line number.

## 4. Validation Modes, Platform Detection, Filtering, and CLI

- **R16:** WHEN validation runs in `template` mode, the system SHALL require all nine dot-free platform directories and root entry templates (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`), forbid all nine dot-prefixed platform directories (`.agents`, `.claude`, `.codex`, `.gemini`, `.opencode`, `.dsh`, `.junie`, `.cursor`, `.github`) with `TEMPLATE_FORBIDDEN_DOT_DIR`, forbid any `skills/` directory with `TEMPLATE_FORBIDDEN_SKILLS_DIR`, and scan every template file for stack-coupled terms and non-English content.

- **R17:** WHEN validation runs in `project` mode without explicit `platforms` and without `canonicalTemplateRoot`, the system SHALL auto-detect and validate all present dot-prefixed platform directories among the nine platforms (detecting `.github` only when Copilot markers `.github/copilot-instructions.md` or `.github/agents` exist), require platform-specific root entry files (`CLAUDE.md`, `GEMINI.md`) only when their corresponding platform is active, and report `HARNESS_MISSING_PATH` if zero platforms are present.

- **R18:** WHERE explicit `platforms` are provided via `ValidateHarnessOptions.platforms` or the read-only CLI flag `--platforms <csv>` in `project` mode, the system SHALL validate exclusively the specified platforms (requiring each specified platform to exist and reporting `checkedPlatforms` in `ValidationSummary`), and reject empty, unknown, or `template`-mode platform filters with `TypeError` in the programmatic API or exit code `2` (`CliUsageError`) in the CLI without modifying files on disk.

- **R19:** WHERE `canonicalTemplateRoot` is provided in `project` mode without an explicit `platforms` filter, the system SHALL require all nine dot-prefixed platforms plus `CLAUDE.md` and `GEMINI.md` and verify normalized file-for-file canonical parity against `packages/agent-conf` for all invariant core files and all nine platforms (ignoring `<!-- BEGIN:... -->` to `<!-- END:... -->` managed blocks in `AGENTS.md`).

## 5. Full Multi-Platform Dogfooding in `Olcina-IA` and Documentation

- **R20:** The system SHALL synchronize all nine dot-prefixed platform directories (`.agents/`, `.claude/`, `.codex/`, `.gemini/`, `.opencode/`, `.dsh/`, `.junie/`, `.cursor/`, `.github/`) and root entry files (`AGENTS.md` preserving the Turborepo managed block, `CLAUDE.md`, `GEMINI.md`, and `CHECKPOINTS.md`) into the root of `Olcina-IA` so that `project`-mode validation with `canonicalTemplateRoot` pointing to `packages/agent-conf` passes with zero errors across all nine platforms.

- **R21:** The system SHALL update `docs/architecture.md` and `packages/agent-conf/README.md` strictly in English to document all nine dot-free platform directories (covering all ten coding-agent tools), default `leader` configuration, and the `platforms` / `--platforms` validation options.
