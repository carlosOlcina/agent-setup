# Architecture — What "Doing a Good Job" Means

> This document defines the technical structure and quality bar of the repository.
> Agents (`spec_author`, `implementer`, `reviewer`) consult and evaluate work against this file.
> When adapting this harness to another project, update this file (together with `docs/conventions.md` and `docs/verification.md`) without modifying generic agent definitions.

## Monorepo Structure (Olcina-IA)

This repository is a monorepo managed with **Turborepo** and **pnpm** (`package.json`, `pnpm-workspace.yaml`, `turbo.json`), configured for multi-service deployment on Vercel (`vercel.json`):

```text
apps/
├── web/                  # Main web application (Next.js 16 + React 19)
└── docs/                 # Documentation application (Next.js 16 + React 19, served under /docs)

packages/
├── agent-conf/           # @repo/agent-conf — 9-platform English static SDD templates (10 tools) and read-only validator
├── cli/                  # @carlos-olcina/ia — public interactive SDD harness CLI and typed library (binary: olcina-ia)
├── ui/                   # @repo/ui — shared React component library
├── eslint-config/        # @repo/eslint-config — shared ESLint configuration
└── typescript-config/    # @repo/typescript-config — shared base tsconfig
```

## Architectural Principles

1. **Task orchestration via Turborepo and pnpm.**
   Run workspace tasks through `pnpm` and `turbo` (see exact commands in `docs/verification.md`), avoiding ad-hoc direct tool invocations that bypass defined scripts.

2. **Clear separation between applications and shared packages:**
   - `apps/web/` and `apps/docs/` contain routes, pages, layouts, and app-specific Next.js logic. The documentation service renders a curated typed catalog at `/docs` and exposes the same content through a public read-only Streamable HTTP MCP endpoint at `/docs/mcp`. Its three documentation tools use the official MCP SDK v2 and `mcp-handler` with stateless modern and legacy compatibility, explicit schemas and validated Origin headers. The service has no runtime access to repository files or the CLI installation engine.
   - `packages/agent-conf/` (`@repo/agent-conf`) is the single source of truth for the pure English 5-agent SDD harness (`leader`, `spec_author`, `implementer`, `reviewer`, `commiter`), nine dot-free platform folders covering ten coding-agent tools (`agents/` unifying Antigravity and the universal `.agents` standard, `claude/`, `codex/`, `gemini/`, `opencode/`, `dsh/`, `junie/`, `cursor/`, `github/`), default `leader` project agent configuration across every platform, root entry templates (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`), stack-agnostic base/adapter templates, and zero-runtime-dependency read-only validation library + CLI (`agent-conf-validate`, supporting `platforms` / `--platforms <csv>` filtering and canonical parity checks). In `project` mode without `canonicalTemplateRoot`, `@repo/agent-conf` permits non-conflicting custom client agents under `.<platform>/agents/` and custom Cordis entries in `.dsh/cordis.patch.yml` while strictly enforcing the five SDD agents and rejecting excluded agents (`secure-auditer`, `skill-generator`) and skill references (`template` and `canonicalTemplateRoot` modes continue enforcing exact five-agent membership). The `Olcina-IA` repository root dogfoods and synchronizes all nine dot-prefixed platform configurations plus root entry files from this canonical English SDD core.
   - `packages/cli/` (`@carlos-olcina/ia`, exposing the single `olcina-ia` binary for `npx @carlos-olcina/ia` usage) exposes the public interactive `@clack/prompts` + `picocolors` TUI, non-interactive CLI (`init`, `add`, `validate`), and typed programmatic API for installing and validating the multi-platform SDD harness across consumer repositories. Its conflict system defaults to non-destructive `"merge"` (`--merge`) owned by each `PlatformStrategy` under `packages/cli/src/core/platforms/strategies/`, deep-merging SDD defaults across JSON, TOML (`.codex/config.toml`), YAML (`.dsh/cordis.patch.yml`), and Markdown/MDC files while preserving custom client keys, managed `<!-- BEGIN:... -->` blocks, custom client agents, `.github/workflows/*`, and root `.claude.json` (when present, without creating it when absent). Planning aggregates collisions, malformed files, and conflicting SDD keys fail-fast into `ConfigConflictError` (exit code `1`) before any disk writes occur. At build time (`scripts/build.mjs`), `packages/cli` copies canonical templates into `dist/templates/` and compiled `@repo/agent-conf/dist/**` validator modules into `dist/vendor/agent-conf/`, rewriting all `"@repo/agent-conf"` specifiers so the published tarball runs standalone with exclusively `@clack/prompts` and `picocolors` in runtime `dependencies`.
   - `packages/ui/` hosts only reusable UI components and primitives shared across apps, decoupled from app routes or secrets.
   - `packages/eslint-config/` and `packages/typescript-config/` centralize shared tooling configurations across the monorepo.

3. **Clean dependency boundaries:**
   - Applications depend on `packages/*`, never on another application (`web` ↔ `docs`).
   - `packages/agent-conf` (`@repo/agent-conf`) remains strictly internal (`private: true`), zero-runtime-dependency, and read-only, and never couples its SDD templates to `Olcina-IA` or any specific technology stack.
   - `packages/cli` (`@carlos-olcina/ia`) references `@repo/agent-conf` strictly in `devDependencies` (`workspace:*`) for build-time bundling and workspace typechecking, declaring zero `workspace:*` entries in runtime `dependencies`.
   - Never introduce circular dependencies between workspace packages.

4. **Strict TypeScript:**
   - Maintain compatibility with `packages/typescript-config/base.json` (`strict: true`, `noUncheckedIndexedAccess: true`, `isolatedModules: true`).
   - Never use `any`; explicitly type public APIs, contracts, and component props.

5. **Routing and composition:**
   - Preserve the routing boundaries in `vercel.json` (`/docs` and `/docs/(.*)` → `docs`, `/(.*)` → `web`).

6. **Verification and testing:**
   - Every new feature with business logic, tooling, or interactive UI ships with automated tests (`pnpm test`) and keeps lint, typecheck, and build green.

## SDD Output Language

The CLI stores the SDD output preference in the target project's `sdd.config.json`.
The shared read-only validator owns the language registry and the configuration
parser. Canonical prompts are written in English and explicitly direct the five
SDD roles to generate Spanish workflow prose when the effective locale is `es`.
New features record `sdd_language` in `feature_list.json` so the validator selects
the proper EARS grammar for each specification, including English history from
before the language setting existed.

## What Not To Do

- ❌ Do not use `console.log()` for debugging or error handling; use explicit typed error handling.
- ❌ Do not duplicate UI components between `apps/web` and `apps/docs` when they belong in `@repo/ui`.
- ❌ Do not introduce circular workspace dependencies, couple `packages/agent-conf` templates to `Olcina-IA` stack details, or add runtime dependencies or file-mutation logic to `packages/agent-conf`.
- ❌ Do not skip typecheck, lint, build, or automated tests when closing a feature.
