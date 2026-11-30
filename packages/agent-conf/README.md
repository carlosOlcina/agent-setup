# `@repo/agent-conf`

Static Spec Driven Development (SDD) harness templates covering nine multi-agent platform configurations (ten coding-agent tools) and a zero-runtime-dependency, stack-agnostic, read-only validation layer.

## Contents

- **Core SDD harness and root entry templates:** `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `CHECKPOINTS.md`, `docs/specs.md`, `specs/README.md`, `progress/current.md`, `progress/history.md`.
- **Project adapter templates (`{{...}}` placeholders):** `docs/architecture.md`, `docs/conventions.md`, `docs/verification.md`, `feature_list.json`.
- **Nine dot-free platform configurations (ten tools, five pure SDD agents, default `leader` orchestrator, zero skills):**
  - `agents/` → copy to `.agents/` (**Antigravity + universal `.agents` standard**): `rules/sdd-leader.md` (`trigger: always_on`) and `agents/{leader,spec_author,implementer,reviewer,commiter}.md` (`mainAgent: true` exclusively on `leader.md`).
  - `claude/` → copy to `.claude/` (**Claude Code**): `settings.json` (`"agent": "leader"`) and `agents/{leader,spec_author,implementer,reviewer,commiter}.md`, paired with root `CLAUDE.md`.
  - `codex/` → copy to `.codex/` (**OpenAI Codex**): `config.toml` (multi-agent enabled) and `agents/{leader,spec_author,implementer,reviewer,commiter}.toml`, paired with root `AGENTS.md`.
  - `gemini/` → copy to `.gemini/` (**Gemini CLI**): `settings.json` (`context.fileName: ["GEMINI.md", "AGENTS.md"]`) and `agents/{leader,spec_author,implementer,reviewer,commiter}.md`, paired with root `GEMINI.md`.
  - `opencode/` → copy to `.opencode/` (**OpenCode V2**): `opencode.json` (`"default_agent": "leader"`) and V2 `agents/{leader,spec_author,implementer,reviewer,commiter}.md` (`mode` + `permissions` object lists).
  - `dsh/` → copy to `.dsh/` (**DeepSeek Harness**): `package.json` (`dsh.bundle.patch`) and `cordis.patch.yml` overriding `@deepseek-ai/dsh-agent-preset-registry` (`default: leader`) and registering hyphenated presets `leader`, `spec-author`, `implementer`, `reviewer`, and `commiter`.
  - `junie/` → copy to `.junie/` (**JetBrains Junie**): `config.json`, `rules/sdd-leader.md` (combining with root `AGENTS.md` without `.junie/AGENTS.md`), and `agents/{leader,spec_author,implementer,reviewer,commiter}.md`.
  - `cursor/` → copy to `.cursor/` (**Cursor**): `rules/sdd-leader.mdc` (`alwaysApply: true`) and `agents/{leader,spec_author,implementer,reviewer,commiter}.md`.
  - `github/` → copy to `.github/` (**GitHub Copilot**): `copilot-instructions.md` and `agents/{leader,spec_author,implementer,reviewer,commiter}.agent.md`.
- **Validation library and read-only CLI (`src/`):** zero external runtime dependencies (Node.js >= 24 built-ins only); validates JSON, TOML, YAML frontmatter (including OpenCode V2 object lists), and DeepSeek Harness Cordis YAML patches.

## Validation Modes and Platform Selection

- **`template` mode:** requires all nine dot-free platform directories and `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md`; forbids all nine dot-prefixed platform directories and any `skills/` directory; enforces English-only, stack-agnostic content.
- **`project` mode (auto-detect):** automatically detects and validates all present dot-prefixed platform directories (detecting `.github` only when Copilot markers `.github/copilot-instructions.md` or `.github/agents` exist) and requires `CLAUDE.md`/`GEMINI.md` only when their platform is active.
- **`project` mode with `platforms` / `--platforms <csv>`:** validates exclusively the specified subset of platforms (requiring each specified platform to exist). Providing `platforms` in `template` mode or with empty/unknown names raises `TypeError` (API) or exit code `2` (CLI).
- **`project` mode with `canonicalTemplateRoot` / `--canonical-root` (without `platforms`):** requires all nine dot-prefixed platforms plus `CLAUDE.md` and `GEMINI.md` and checks normalized file-for-file canonical parity against `packages/agent-conf` (ignoring `<!-- BEGIN:... -->` to `<!-- END:... -->` managed blocks in `AGENTS.md`).

## Usage

### CLI (read-only)

```bash
agent-conf-validate --mode template --root packages/agent-conf
agent-conf-validate --mode project --root . --canonical-root packages/agent-conf
agent-conf-validate --mode project --root /path/to/repo --platforms claude,cursor,github
agent-conf-validate --mode project --root /path/to/repo --json
```

This CLI is strictly read-only and never writes or mutates files on disk. Subcommands such as `init`, `update`, `install`, `sync`, or `upgrade` are rejected with exit code `2`.

### Programmatic API

```ts
import {
  AGENT_PLATFORMS,
  assertValidHarness,
  detectProjectPlatforms,
  formatValidationReport,
  runCli,
  stripManagedBlocks,
  validateHarness,
} from "@repo/agent-conf";

const result = validateHarness({
  rootDir: "/path/to/repo",
  mode: "project",
  platforms: ["claude", "cursor", "github"],
});
```
