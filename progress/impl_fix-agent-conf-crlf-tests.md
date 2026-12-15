# Implementation Report — `fix-agent-conf-crlf-tests`

## Summary

Eliminated deterministic Windows CRLF (`core.autocrlf=true`) fixture mutation failures in `packages/agent-conf/tests/` by normalizing CRLF and CR line endings to LF in `readFixtureFile`, adding checked line-ending-agnostic replacement helpers (`normalizeTestLineEndings`, `replaceFixtureText`, `mutateFixtureFile`), updating all fixture mutations across `agents-validation.test.ts`, `project-adapter.test.ts`, and `package-templates.test.ts`, and adding dedicated CRLF/LF and error-path regression tests strictly following `specs/fix-agent-conf-crlf-tests/{requirements.md,design.md,tasks.md}`.

All five tasks `T1`–`T5` are checked off `[x]` in `specs/fix-agent-conf-crlf-tests/tasks.md`. Status in `feature_list.json` remains `"in_progress"` pending `reviewer` audit and the Gate 2 human acceptance gate.

## Files Created and Modified

### Modified

- `packages/agent-conf/tests/helpers.ts` — exported `FixtureReplacement`, `normalizeTestLineEndings`, `replaceFixtureText`, and `mutateFixtureFile`; normalized CRLF and CR line endings to LF in `readFixtureFile`; kept `writeFixtureFile` and `snapshotDirectoryTree` verbatim; enforced explicit `Error` throws on empty replacement lists, empty search patterns, missing targets, or no-op replacements when search and replacement differ.
- `packages/agent-conf/tests/agents-validation.test.ts` — replaced all raw `.replace(...)` fixture mutations (`default leader`, `OpenCode V2`, `DSH`, `role tools`, `non-English`, and `parity` tests) with `mutateFixtureFile`; added a dedicated `fixture line-ending normalization and CRLF/LF regression coverage` suite covering `R1`–`R4`, `R6`, and `R8`.
- `packages/agent-conf/tests/project-adapter.test.ts` — replaced the raw `.replace(...)` mutation on `AGENTS.md` with `mutateFixtureFile`.
- `packages/agent-conf/tests/package-templates.test.ts` — switched the `cursor/rules/sdd-leader.mdc` read to `readFixtureFile` and added an explicit assertion for `pkgJson.private === true` alongside `pkgJson.dependencies === undefined`.
- `specs/fix-agent-conf-crlf-tests/tasks.md` — marked `[x]` for `T1`–`T5`.
- `progress/current.md` — tracked task execution and verification logs in real time.

### Created

- `progress/impl_fix-agent-conf-crlf-tests.md` — this implementation and traceability report.

### Unmodified Scope Verification (`R7`, `R8`)

- Zero modifications to `packages/agent-conf/src/**`, static templates under `packages/agent-conf/`, `packages/agent-conf/package.json`, `packages/cli/**`, or `apps/**`.
- Note on Prettier formatting on Windows (`core.autocrlf=true`): running `pnpm exec prettier --write "packages/agent-conf/tests/**/*.ts"` before the final `prettier --check` normalized working-tree line endings on disk from CRLF to LF across `packages/agent-conf/tests/**/*.ts` so `pnpm exec prettier --check "packages/agent-conf/tests/**/*.ts"` exits `0`. The four untouched test files (`cli.test.ts`, `dogfooding-repo.test.ts`, `parsers.test.ts`, `specs-validation.test.ts`) have zero lines of `git diff` (matching git index `i/lf`).

## Requirements Traceability (`R1`–`R8`)

| Requirement | Test File | Test Case(s) |
| --- | --- | --- |
| **R1** | `packages/agent-conf/tests/agents-validation.test.ts`<br>`packages/agent-conf/tests/package-templates.test.ts` | `normalizes CRLF and CR line endings in readFixtureFile while preserving verbatim line endings in writeFixtureFile and snapshotDirectoryTree (R1, R2)`<br>`rejects dot-prefixed dirs across all 9 platforms, skills dirs, stack coupling in new platform templates, missing placeholders, and non-English prose in template mode (R4, R15, R16)` |
| **R2** | `packages/agent-conf/tests/agents-validation.test.ts` | `normalizes CRLF and CR line endings in readFixtureFile while preserving verbatim line endings in writeFixtureFile and snapshotDirectoryTree (R1, R2)`<br>`produces identical validateHarness pass and role-tool failure results on explicit CRLF and LF disk fixtures for OpenCode V2, DSH, Junie, and GitHub Copilot (R2, R6, R8)` |
| **R3** | `packages/agent-conf/tests/agents-validation.test.ts` | `executes checked replacements in replaceFixtureText and mutateFixtureFile across LF, CRLF, and CR inputs and throws explicit Errors on empty, missing, or no-op targets (R3, R4)` |
| **R4** | `packages/agent-conf/tests/agents-validation.test.ts` | `executes checked replacements in replaceFixtureText and mutateFixtureFile across LF, CRLF, and CR inputs and throws explicit Errors on empty, missing, or no-op targets (R3, R4)` |
| **R5** | `packages/agent-conf/tests/agents-validation.test.ts`<br>`packages/agent-conf/tests/project-adapter.test.ts`<br>`packages/agent-conf/tests/package-templates.test.ts` | `enforces native and always-on default leader contracts across all 9 platforms and root AGENTS.md (R5, R6, R7, R11)`<br>`enforces OpenCode V2 schema (rejecting V1 keys, validating mode and V2 permissions object lists) (R12)`<br>`enforces DeepSeek Harness bundle manifest linkage, hyphenated preset IDs, required plugins, skill plugin rejection, and role tool restrictions (R13, R15)`<br>`enforces role tool and metadata contracts across Antigravity, Claude Code, Codex, Gemini CLI, Junie, Cursor, and GitHub Copilot (R14)`<br>`rejects forbidden skill references across all 9 platforms and residual non-English prose with file and line numbers (R15)`<br>`detects H1, ordered H2, and output contract parity mismatches across all 9 platforms (R8)`<br>`rejects residual Spanish in canonical SDD files and active entry files while ignoring managed blocks (R15)`<br>`rejects dot-prefixed dirs across all 9 platforms, skills dirs, stack coupling in new platform templates, missing placeholders, and non-English prose in template mode (R4, R15, R16)` |
| **R6** | `packages/agent-conf/tests/agents-validation.test.ts` | `produces identical validateHarness pass and role-tool failure results on explicit CRLF and LF disk fixtures for OpenCode V2, DSH, Junie, and GitHub Copilot (R2, R6, R8)` |
| **R7** | `packages/agent-conf/tests/package-templates.test.ts`<br>Git scope check | `exposes internal @repo/agent-conf package with zero runtime dependencies and CLI bin (R9)`<br>`passes template validation cleanly across all 9 platforms and 63 English stack-agnostic template files (R1, R4, R8, R16)`<br>Verified via `git diff --name-only` that `packages/agent-conf/src/**`, static templates, `packages/agent-conf/package.json`, `packages/cli/**`, and `apps/**` have zero modifications. |
| **R8** | `packages/agent-conf/tests/package-templates.test.ts`<br>`packages/agent-conf/tests/agents-validation.test.ts`<br>`packages/agent-conf/tests/cli.test.ts` | `exposes internal @repo/agent-conf package with zero runtime dependencies and CLI bin (R9)` (`pkgJson.private === true`, `pkgJson.dependencies === undefined`)<br>`produces identical validateHarness pass and role-tool failure results on explicit CRLF and LF disk fixtures for OpenCode V2, DSH, Junie, and GitHub Copilot (R2, R6, R8)` (`snapshotDirectoryTree` invariance)<br>`supports --platforms <csv> and --platforms=<csv> filtering in project mode and fails when a requested platform is missing (R18)` & `returns exit code 1 when validation fails without modifying target files (R18)`<br>Plus full passing Prettier, lint, typecheck, build, test, and canonical CLI verification below. |

## Verification Executed After Last Edit

1. **Prettier style check:**
   - Command: `pnpm exec prettier --check "packages/agent-conf/tests/**/*.ts"`
   - Result: **PASS** (`exit 0`, `All matched files use Prettier code style!`)
2. **Workspace ESLint:**
   - Command: `pnpm lint`
   - Result: **PASS** (`exit 0`, `5 successful, 5 total`, `0` warnings via `eslint --max-warnings 0`)
3. **Workspace TypeScript check:**
   - Command: `pnpm check-types`
   - Result: **PASS** (`exit 0`, `5 successful, 5 total`, `0` errors)
4. **Workspace build:**
   - Command: `pnpm build`
   - Result: **PASS** (`exit 0`, `4 successful, 4 total`; `olcina-ia` bundled 63 template files across 9 platforms)
5. **Uncached `@repo/agent-conf` test suite:**
   - Command: `pnpm --filter @repo/agent-conf test`
   - Result: **PASS** (`exit 0`, `42/42` tests passed across `11` suites, `0` failures, `0` skipped)
6. **Workspace test suite:**
   - Command: `pnpm test`
   - Result: **PASS** (`exit 0`, `6 successful, 6 total`; `@repo/agent-conf` `42/42` and `olcina-ia` `41/41`)
7. **Olcina-IA dogfooding canonical CLI validation:**
   - Command: `node packages/agent-conf/dist/cli.js --mode project --root . --canonical-root packages/agent-conf`
   - Result: **PASS** (`exit 0`, `SDD Harness Validation: PASS`, `Platforms: agents, claude, codex, gemini, opencode, dsh, junie, cursor, github`, `Checked files: 78 | Errors: 0 | Warnings: 0`)
8. **Scope diff verification:**
   - Command: `git diff --name-only`
   - Result: `feature_list.json`, `packages/agent-conf/tests/agents-validation.test.ts`, `packages/agent-conf/tests/helpers.ts`, `packages/agent-conf/tests/package-templates.test.ts`, `packages/agent-conf/tests/project-adapter.test.ts`, `progress/current.md` (plus untracked `specs/fix-agent-conf-crlf-tests/` and `progress/impl_fix-agent-conf-crlf-tests.md`).
