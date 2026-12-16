# `@carlos-olcina/ia`

Interactive multi-platform Spec Driven Development (SDD) harness CLI and typed programmatic library exposing the single `olcina-ia` binary for `npx @carlos-olcina/ia` usage.

`@carlos-olcina/ia` installs, configures, extends, and validates the pure English 5-agent SDD harness (`leader`, `spec_author`, `implementer`, `reviewer`, `commiter`) across nine coding-agent platforms covering ten tools, bundling canonical templates and read-only validation logic from `@repo/agent-conf` (strictly private, zero-runtime-dependency, and read-only) into a standalone npm package with only `@clack/prompts` and `picocolors` at runtime.

## Supported Platforms (9 Platforms, 10 Tools)

| Platform ID | Tool(s)                                    | Generated Project Files                                                  |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `agents`    | Antigravity & Universal `.agents` Standard | `.agents/rules/sdd-leader.md`, `.agents/agents/*.md`                     |
| `claude`    | Claude Code                                | `CLAUDE.md`, `.claude/settings.json`, `.claude/agents/*.md`              |
| `codex`     | OpenAI Codex                               | `.codex/config.toml`, `.codex/agents/*.toml`                             |
| `gemini`    | Gemini CLI                                 | `GEMINI.md`, `.gemini/settings.json`, `.gemini/agents/*.md`              |
| `opencode`  | OpenCode V2                                | `.opencode/opencode.json`, `.opencode/agents/*.md`                       |
| `dsh`       | DeepSeek Harness (Cordis)                  | `.dsh/package.json`, `.dsh/cordis.patch.yml`                             |
| `junie`     | JetBrains Junie                            | `.junie/config.json`, `.junie/rules/sdd-leader.md`, `.junie/agents/*.md` |
| `cursor`    | Cursor                                     | `.cursor/rules/sdd-leader.mdc`, `.cursor/agents/*.md`                    |
| `github`    | GitHub Copilot                             | `.github/copilot-instructions.md`, `.github/agents/*.agent.md`           |

## Installation

Requires **Node.js >= 24**. Run directly with `npx @carlos-olcina/ia` without global installation:

```bash
npx @carlos-olcina/ia init
```

## CLI Usage

```text
npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]
```

### Subcommands

- `init` (default): Initialize the SDD harness in a repository, auto-detect stack and verification commands, resolve all 30 `{{...}}` adapter placeholders (`docs/architecture.md`, `docs/conventions.md`, `docs/verification.md`, `feature_list.json`), install selected platforms, non-destructively merge SDD defaults into existing configurations by default (`--merge`, preserving existing client settings, custom client agents, root `.claude.json` when present, and `<!-- BEGIN:<id> -->`..`<!-- END:<id> -->` managed blocks while leaving existing `CHECKPOINTS.md`, `docs/*`, `progress/*`, `specs/README.md`, and `feature_list.json` untouched), and run post-install harness validation.
- `add`: Add one or more platforms to a repository while merging platform configurations non-destructively (`--merge` default) and leaving existing configured adapter and core files untouched unless `--overwrite` is supplied. Requires `--platforms <csv>` when `--yes` is set.
- `validate`: Run read-only `project`-mode SDD harness validation on the target repository (permitting non-conflicting custom client agents under `.<platform>/agents/` and custom Cordis entries in `.dsh/cordis.patch.yml`).

### Options

- `--root <dir>` — Target repository directory (defaults to current working directory).
- `--platforms <csv>` — Comma-separated list of platforms (`agents,claude,codex,gemini,opencode,dsh,junie,cursor,github`).
- `--yes`, `-y` — Accept auto-detected defaults non-interactively.
- `--merge` — Non-destructively merge SDD defaults into existing configurations while preserving client settings and custom agents (default conflict policy; mutually exclusive with `--overwrite` and `--skip-existing`).
- `--overwrite` — Overwrite existing files while preserving `<!-- BEGIN:... -->`..`<!-- END:... -->` managed blocks.
- `--skip-existing` — Skip existing files and create only missing files.
- `--dry-run` — Preview planned creations, merges, overwrites, and skips without writing to disk.
- `--no-validate` — Skip post-install harness validation on `init` or `add`.
- `--json` — Emit machine-readable JSON output for `init`, `add`, or `validate`.
- `--help`, `-h` — Show CLI help and exit `0`.
- `--version`, `-v` — Show CLI version and exit `0`.

### Non-Destructive Client Configuration Merge & `ConfigConflictError`

When existing platform configurations are present, `@carlos-olcina/ia` defaults to `"merge"` via per-platform `PlatformStrategy` modules (`mergeContent` + `inspectAuxiliaryFiles`):

- **JSON** (`.claude/settings.json`, root `.claude.json` when already present without creating it when absent, `.gemini/settings.json`, `.opencode/opencode.json`, `.dsh/package.json`, `.junie/config.json`): deep-merges required SDD defaults while preserving existing keys, nested objects, and arrays.
- **TOML** (`.codex/config.toml`): deep-merges `[features]` (`multi_agent = true`) and `[agents]` (`enabled = true`, `max_concurrent_threads_per_session >= 1`) while preserving existing keys, custom tables, and arrays.
- **YAML** (`.dsh/cordis.patch.yml`): merges `agent-preset-registry` (`default: leader`) and the 5 SDD presets while preserving custom Cordis plugins and custom client presets.
- **Markdown / MDC** (`AGENTS.md` in `init` mode, `CLAUDE.md`, `GEMINI.md`, `.agents/rules/sdd-leader.md`, `.junie/rules/sdd-leader.md`, `.cursor/rules/sdd-leader.mdc`, `.github/copilot-instructions.md`): preserves `<!-- BEGIN:... -->` managed blocks, custom frontmatter keys, and client instructions idempotently.
- **Custom Client Assets:** non-conflicting custom agents under `.<platform>/agents/` and unrelated files such as `.github/workflows/*` remain untouched.
- **Fail-Fast Safety (`ConfigConflictError`):** colliding non-SDD SDD-named agent/preset files, malformed JSON/TOML/YAML/frontmatter, and conflicting SDD keys (such as non-`"leader"` default agent or disabled Codex multi-agent flags) abort during planning with `ConfigConflictError` (exit code `1`) and **zero filesystem writes**.

### Exit Codes

- `0`: Operation succeeded (or `--help` / `--version`).
- `1`: Validation failed, configuration conflict detected (`ConfigConflictError`), or interactive setup was cancelled (`CTRL+C`).
- `2`: Invalid CLI usage (unknown flag, invalid `--platforms`, mutually exclusive conflict flags, `--merge` on `validate`, or interactive mode without TTY and without `--yes`).

## Programmatic API

```ts
import {
  AGENT_PLATFORMS,
  addPlatforms,
  ConfigConflictError,
  detectProjectContext,
  formatCliValidationReport,
  initHarness,
  planHarnessInstallation,
  runCli,
  validateProjectHarness,
} from "@carlos-olcina/ia";

const detection = detectProjectContext("/path/to/repo");
try {
  const result = await initHarness({
    rootDir: "/path/to/repo",
    platforms: ["claude", "cursor", "github"],
    conflictPolicy: "merge",
    validate: true,
  });
} catch (error) {
  if (error instanceof ConfigConflictError) {
    console.error(error.conflicts);
  }
}
```

## SDD Output Language

The interactive installer offers English and Spanish as the SDD output language.
English is the default for a project without a saved preference. The installer
saves the selection in `sdd.config.json`. Interactive `init` lets you review or
change the saved language, and `add` reuses it when installing another platform.

The SDD agents use the selected language for new specifications, workflow
reports, and other workflow prose. Each new feature records its authored
language so changing the project preference preserves validation of earlier specs.

## License

MIT — see [LICENSE](./LICENSE).
