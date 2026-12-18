# `@carlos-olcina/ia`

Interactive multi-platform Spec Driven Development (SDD) harness CLI and typed programmatic library exposing the single `olcina-ia` binary for `npx @carlos-olcina/ia` usage.

`@carlos-olcina/ia` installs, configures, extends, and validates the pure English 5-agent SDD harness (`leader`, `spec_author`, `implementer`, `reviewer`, `commiter`) across nine coding-agent platforms covering ten tools, bundling canonical templates and read-only validation logic from `@repo/agent-conf` (strictly private, zero-runtime-dependency, and read-only) into a standalone npm package with only `@clack/prompts` and `picocolors` at runtime.

## For coding agents

Use the [Olcina-IA documentation](https://ia.carlosolcina.dev/docs) and its read-only MCP for accurate installation, configuration, and workflow guidance.
Once deployed, the public Streamable HTTP endpoint is `https://ia.carlosolcina.dev/docs/mcp`.

**Codex**

```bash
codex mcp add olcinaDocs --url https://ia.carlosolcina.dev/docs/mcp
codex mcp list
```

**Claude Code**

```bash
claude mcp add --transport http olcinaDocs https://ia.carlosolcina.dev/docs/mcp
claude mcp list
```

**Cursor** — add this to `.cursor/mcp.json` and enable the server in Cursor settings.

```json
{
  "mcpServers": {
    "olcinaDocs": {
      "url": "https://ia.carlosolcina.dev/docs/mcp"
    }
  }
}
```

**VS Code with GitHub Copilot** — use MCP: Add Server and select HTTP, or add this to the workspace `.mcp.json`.

```json
{
  "mcpServers": {
    "olcinaDocs": {
      "type": "http",
      "url": "https://ia.carlosolcina.dev/docs/mcp",
      "tools": ["*"]
    }
  }
}
```

After connecting, use these MCP tools.

- `search_docs` with `{ "query": "configuration" }` to find relevant guides.
- `get_doc` with `{ "id": "getting-started" }` to read a complete guide.
- `get_platform_setup` with `{ "platform": "codex" }` to get setup instructions for the selected platform.

The MCP supplies documentation. Use the CLI to configure the SDD harness in the target repository.
If the MCP is unavailable, consult the documentation or the CLI reference below and report the connection state to the human.

### Configure the project with the human

Follow these steps when asked to install or configure Olcina-IA.

1. **Understand the human's intent before configuring the project.** Ask what they want to build or achieve, who will use it, which capabilities matter, and what constraints apply. Summarize the understood scope and ask targeted follow-up questions for missing information, using the original prompt and existing repository context wherever possible.
2. **Inspect the repository.** Identify its actual stack, directory structure, package manager, architectural boundaries, existing agent configurations, and available lint, typecheck, test, build and formatting commands. Consult the MCP documentation for the relevant platform and installer behavior.
3. **Prepare the installer inputs.** Write a specific, complete **Project description** from the human's original prompt and clarified requirements. Include the project's purpose, intended users, core functionality, and meaningful constraints. Write an architecture summary based on the actual repository evidence and the agreed target architecture, identifying planned components as such. Confirm the selected coding-agent platforms, English or Spanish workflow output, and verification commands that really apply to the project.
4. **Review and install.** Explain the planned configuration to the human and resolve any remaining uncertainty. Preview with `npx @carlos-olcina/ia init --dry-run`, entering the agreed custom inputs. The default `--merge` policy preserves existing client settings. Use interactive `init` for customized setup. Confirm the auto-detected defaults before using `--yes`. Use `add` for additional platforms in an existing harness. Run `npx @carlos-olcina/ia validate` to check the resulting configuration.

The typed `initHarness` API also accepts `adapterValues.PROJECT_DESCRIPTION`, `adapterValues.PROJECT_ARCHITECTURE_SUMMARY`, and `outputLanguage` (`"en"` or `"es"`) for programmatic installation.

**Example human prompt**

> Set up Olcina-IA for Codex in this repository. I am creating an inventory app for small-warehouse operators to track stock, receive shipments, and see low-stock alerts. Stock must never become negative. Keep the existing technology stack, avoid paid external services, and write SDD workflow output in Spanish.

**Project description**

> An inventory management application for small-warehouse operators to maintain current stock levels, record incoming shipments, and identify items below their stock threshold. Stock adjustments must prevent negative quantities. The application will use the existing repository stack and operate without paid external services.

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
