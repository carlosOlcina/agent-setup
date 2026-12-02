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
