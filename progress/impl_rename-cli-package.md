# Implementation Report — `rename-cli-package`

- **Feature:** `rename-cli-package`
- **Status:** `in_progress` (awaiting `reviewer` review and Gate 2 human acceptance; not marked `done`, no commit/push/PR, no `npm publish`)
- **Date:** 2026-12-15

## Notes

- **Spec filename typo note:** `specs/rename-cli-package/design.md` and `specs/rename-cli-package/tasks.md` originally referenced `packages/cli/tests/detection-placeholders.test.ts`; the actual file in the repository is `packages/cli/tests/detect-placeholders.test.ts`, which was updated in `T5` and corrected in the spec by `spec_author`.
- **Review loop fixes (round 2):**
  - `spec_author` updated `specs/rename-cli-package/{requirements,design,tasks}.md` to strict English EARS format (`- **R<n>:**` delimiter and EARS patterns) and fixed the `detect-placeholders.test.ts` filename typo.
  - Tightened `R6`, `R7`, and `R10` assertions in `packages/cli/tests/cli-commands.test.ts`:
    - `R6`: `-h` now asserts exact `shortHelp.stdout === helpOutcome.stdout` and `shortHelp.stderr === ""`.
    - `R7`: `--version`, `-v`, and `dist/cli.js --version` now assert exact `${PACKAGE_NAME} v${PACKAGE_VERSION}\n` (including trailing `\n`, without `.trim()`) and `shortVersionOutcome.stderr === ""`.
    - `R10`: Anchored `init (dry-run)` and `init complete` assertions with `^`, and added non-JSON `add` text-output assertions for both `/^@carlos-olcina\/ia add \(dry-run\)/` and `/^@carlos-olcina\/ia add complete/`.
- **Out-of-scope baseline failures:** Workspace `pnpm test` runs `@repo/agent-conf:test` to `36/39` passing with ONLY the 3 pre-existing CRLF line-ending assertion failures in `packages/agent-conf/tests/agents-validation.test.ts` (lines `438`, `533`, `608`; assertions at lines `519`, `602`, `746`), isolated separately on `origin/feat/fix-agent-conf-crlf-tests`. `packages/agent-conf/tests/dogfooding-repo.test.ts` passes `3/3` with zero `SPEC_*` errors. Per `AGENTS.md` §3 and spec scope, `packages/agent-conf/` was NOT modified.
- **Scope guard:** No edits were made to `packages/agent-conf/`, closed specs (`specs/interactive-cli/`, `specs/client-config-merge/`), or historical progress logs (`progress/history.md`, `progress/impl_*.md`, `progress/review_*.md`, `progress/pr_*.md`). `npm publish` was NOT executed.
- **Acyclic const import:** `packages/cli/src/const/help-text.const.ts` imports `CLI_BIN_NAMES` directly from `./cli-bin-names.const.js` (alongside `./agent-platforms.const.js` and `./package-name.const.js`), never from `./index.js`.
- **Minor test regex adjustment during verification:** The first test run caught a double space between the cyan badge (` ${PACKAGE_NAME} `) and `v0.1.0` in `interactive-flow.test.ts`; line 96 was updated from `/@carlos-olcina\/ia v\d+\.\d+\.\d+/` to `/@carlos-olcina\/ia\s+v\d+\.\d+\.\d+/`. All checks were re-run cleanly after that edit.

## Files Modified

- `packages/cli/package.json` — set `"name": "@carlos-olcina/ia"` and updated `"description"` to `"Interactive multi-platform Spec Driven Development (SDD) harness CLI and library (binaries: olcina-ia, olcina)."`; preserved `version`, `private`, `license`, `publishConfig.access`, `files`, `exports`, `bin`, `dependencies`, and `devDependencies`.
- `packages/cli/tsconfig.json` — replaced `"olcina-ia"` path alias with `"@carlos-olcina/ia": ["./src/index.ts"]`.
- `packages/cli/src/const/package-name.const.ts` — set `PACKAGE_NAME = "@carlos-olcina/ia"` and removed provisional wording from JSDoc.
- `packages/cli/src/const/cli-bin-names.const.ts` — retained `CLI_BIN_NAMES = ["olcina-ia", "olcina"] as const` and removed provisional wording from JSDoc.
- `packages/cli/src/const/help-text.const.ts` — imported `CLI_BIN_NAMES` from sibling `./cli-bin-names.const.js`, listed `olcina-ia`, `olcina`, and `npx @carlos-olcina/ia` in `Usage:`, and replaced `Notice:` with `Package: @carlos-olcina/ia (binaries: olcina-ia, olcina)`.
- `packages/cli/src/cli.ts` — removed `(provisional)` suffix from `--version` stdout output.
- `packages/cli/src/ui/banner.ts` — removed `(provisional)` suffix from banner version label.
- `packages/cli/src/ui/prompts.ts` — imported `CLI_BIN_NAMES` and used `CLI_BIN_NAMES[0]` for `` `olcina-ia validate` `` command hints in both completion and validation-error outros while keeping `${PACKAGE_NAME}` as the package subject in the validation-error outro.
- `packages/cli/scripts/build.mjs` — updated build summary stdout prefix from `Built olcina-ia:` to `Built @carlos-olcina/ia:`.
- `packages/cli/README.md` — retitled to ``# `@carlos-olcina/ia` ``, removed provisional notice, documented `olcina-ia`/`olcina` binaries, scoped `npx`/`npm install -g`/ESM `import` examples, and `@repo/agent-conf` strictly private/zero-runtime-dependency/read-only boundary.
- `docs/architecture.md` — updated `packages/cli` references (tree comment, architecture principle #2, dependency boundary #3) to `@carlos-olcina/ia` with binaries `olcina-ia` and `olcina`, removed provisional wording, preserved `@repo/agent-conf` boundary.
- `packages/cli/tests/helpers.ts` — updated type import to `"@carlos-olcina/ia"`.
- `packages/cli/tests/client-merge.test.ts` — updated import to `"@carlos-olcina/ia"`.
- `packages/cli/tests/platform-strategies.test.ts` — updated import to `"@carlos-olcina/ia"`.
- `packages/cli/tests/installer-managed-blocks.test.ts` — updated import to `"@carlos-olcina/ia"`.
- `packages/cli/tests/detect-placeholders.test.ts` — updated import to `"@carlos-olcina/ia"`.
- `packages/cli/tests/modularity.test.ts` — updated namespace import and missing-export assertion message to `@carlos-olcina/ia`.
- `packages/cli/tests/programmatic-api.test.ts` — updated import and asserted `PACKAGE_NAME === "@carlos-olcina/ia"` (keeping `CLI_BIN_NAMES` as `["olcina-ia", "olcina"]`).
- `packages/cli/tests/cli-commands.test.ts` — updated import, `--help`/`-h` exact parity assertions (`R6`), `--version`/`-v`/`dist/cli.js --version` exact trailing-`\n` assertions without `(provisional)` (`R7`), and anchored `^` `init`/`add` `(dry-run)` and `complete` text-output assertions (`R10`).
- `packages/cli/tests/interactive-flow.test.ts` — updated import, banner assertions (no `provisional`), completion outro `` `olcina-ia validate` `` assertion, and added test covering the validation-error outro hint.
- `packages/cli/tests/package-contract.test.ts` — updated import and assertions for manifest metadata, `description`, `tsconfig.json` alias, `scripts/build.mjs` log line, `README.md`, `docs/architecture.md`, and added stale active package-name / provisional / bare-scoped-command guard (without self-matching regexes).
- `packages/cli/tests/pack-standalone.test.ts` — updated type import, test title, asserted exact tarball `carlos-olcina-ia-0.1.0.tgz`, unpacked into `node_modules/@carlos-olcina/ia`, asserted packed `name`, `version`, `private`, `publishConfig.access`, exclusive runtime deps, executed both `olcina-ia` and `olcina` binaries, and imported `"@carlos-olcina/ia"` outside the monorepo.
- `specs/rename-cli-package/tasks.md` — checked off `T1` through `T8`.
- `progress/current.md` — updated live session status and log.

### Files Verified Without Modification

- `packages/cli/src/ui/report.ts` — already interpolates `${PACKAGE_NAME}` in `formatOperationTextOutput` headers.
- `packages/cli/tsconfig.build.json` — no `paths` alias present.
- `packages/cli/LICENSE` — references `Olcina-IA` project contributors.
- `pnpm-lock.yaml` — importer keyed by path (`packages/cli`).

### Files Created

- `progress/impl_rename-cli-package.md`

### Files Deleted

- None.

## Requirement Traceability (`R1..R18` → Test)

| Req | Test File | Test Case / Verification |
| --- | --- | --- |
| R1 | `packages/cli/tests/package-contract.test.ts` | `declares public npm package metadata with scoped @carlos-olcina/ia naming, MIT license, and exclusive runtime deps (R1, R2, R3, R4, R5, R11, R12, R13)` |
| R1 | `packages/cli/tests/pack-standalone.test.ts` | `packs @carlos-olcina/ia and executes both CLI binaries and programmatic API outside the monorepo with exclusively @clack/prompts and picocolors (R1, R2, R16)` |
| R2 | `packages/cli/tests/package-contract.test.ts` | `declares public npm package metadata with scoped @carlos-olcina/ia naming, MIT license, and exclusive runtime deps (R1, R2, R3, R4, R5, R11, R12, R13)` |
| R2 | `packages/cli/tests/pack-standalone.test.ts` | `packs @carlos-olcina/ia and executes both CLI binaries and programmatic API outside the monorepo with exclusively @clack/prompts and picocolors (R1, R2, R16)` |
| R2 | `packages/cli/tests/modularity.test.ts` | `removes legacy monoliths and preserves decomposed SRP modules, DRY fs.util reuse, and public exports/binary (R1, R4, R18, R27, R30, R31)` |
| R3 | `packages/cli/tests/package-contract.test.ts` | `declares public npm package metadata with scoped @carlos-olcina/ia naming, MIT license, and exclusive runtime deps (R1, R2, R3, R4, R5, R11, R12, R13)` |
| R4 | `packages/cli/tests/package-contract.test.ts` | `declares public npm package metadata with scoped @carlos-olcina/ia naming, MIT license, and exclusive runtime deps (R1, R2, R3, R4, R5, R11, R12, R13)` |
| R4 | `packages/cli/tests/programmatic-api.test.ts` | `exports all documented constants, functions, and error classes (R18)` |
| R5 | `packages/cli/tests/programmatic-api.test.ts` | `exports all documented constants, functions, and error classes (R18)` |
| R6 | `packages/cli/tests/cli-commands.test.ts` | `prints help and version cleanly with exit code 0 (R15)` |
| R7 | `packages/cli/tests/cli-commands.test.ts` | `prints help and version cleanly with exit code 0 (R15)` |
| R8 | `packages/cli/tests/interactive-flow.test.ts` | `runs interactive init with colored banner, spinners, 9-platform (detected) hints, command validation, managed-block conflict prompt, and colored report (R5, R7, R10, R12, R14)` |
| R9 | `packages/cli/tests/interactive-flow.test.ts` | `runs interactive init with colored banner, spinners, 9-platform (detected) hints, command validation, managed-block conflict prompt, and colored report (R5, R7, R10, R12, R14)` and `uses olcina-ia validate hint in interactive validation-error outro (R9)` |
| R10 | `packages/cli/tests/cli-commands.test.ts` | `executes default init, add, validate, --dry-run, --no-validate, --skip-existing, --overwrite, and --json deterministically (R14, R15, R16)` |
| R11 | `packages/cli/tests/package-contract.test.ts` | `declares public npm package metadata with scoped @carlos-olcina/ia naming, MIT license, and exclusive runtime deps (R1, R2, R3, R4, R5, R11, R12, R13)` + live `pnpm --filter @carlos-olcina/ia build` stdout |
| R12 | `packages/cli/tests/package-contract.test.ts` | `declares public npm package metadata with scoped @carlos-olcina/ia naming, MIT license, and exclusive runtime deps (R1, R2, R3, R4, R5, R11, R12, R13)` |
| R13 | `packages/cli/tests/package-contract.test.ts` | `declares public npm package metadata with scoped @carlos-olcina/ia naming, MIT license, and exclusive runtime deps (R1, R2, R3, R4, R5, R11, R12, R13)` |
| R14 | `packages/cli/tests/package-contract.test.ts` | `documents packages/cli (@carlos-olcina/ia) and bundling boundary in English in root docs/architecture.md without stale active references (R14, R18)` |
| R15 | `packages/cli/tests/*.ts` + `packages/cli/tests/package-contract.test.ts` | All 11 test/helper files import from `"@carlos-olcina/ia"` (typechecked + executed); `documents packages/cli (@carlos-olcina/ia) and bundling boundary in English in root docs/architecture.md without stale active references (R14, R18)` |
| R16 | `packages/cli/tests/pack-standalone.test.ts` | `packs @carlos-olcina/ia and executes both CLI binaries and programmatic API outside the monorepo with exclusively @clack/prompts and picocolors (R1, R2, R16)` |
| R17 | `packages/cli/tests/modularity.test.ts` | All 7 tests in `SOLID modular decomposition, interface isolation, const isolation, errors isolation, and clean code bounds` |
| R18 | `packages/cli/tests/package-contract.test.ts` | `documents packages/cli (@carlos-olcina/ia) and bundling boundary in English in root docs/architecture.md without stale active references (R14, R18)` + `git grep` stale-reference audit |

## Verification Commands & Exact Results

1. `pnpm --filter @carlos-olcina/ia build` (executed both directly after final edits to `src/` and `scripts/build.mjs`, and again via `pnpm test` / Turbo `@carlos-olcina/ia:build` after the round-2 test edits)
   - Exit code: `0`
   - Key stdout:
     ```text
     $ node scripts/build.mjs
     Built @carlos-olcina/ia: bundled 63 template files across 9 platforms.
     ```
2. `pnpm --filter @carlos-olcina/ia lint` (after round-2 edit)
   - Exit code: `0`
   - Stdout: `$ eslint . --max-warnings 0` (0 errors, 0 warnings)
3. `pnpm --filter @carlos-olcina/ia check-types` (after round-2 edit)
   - Exit code: `0`
   - Stdout: `$ tsc --noEmit` (0 errors)
4. `pnpm --filter @carlos-olcina/ia test` (after round-2 edit; confirms `node --test` discovered and passed `pack-standalone.test.ts`)
   - Exit code: `0`
   - Summary:
     ```text
     ℹ tests 42
     ℹ suites 10
     ℹ pass 42
     ℹ fail 0
     ℹ cancelled 0
     ℹ skipped 0
     ℹ todo 0
     ℹ duration_ms 12151.2844
     ```
   - Standalone pack test result:
     ```text
     ✔ packs @carlos-olcina/ia and executes both CLI binaries and programmatic API outside the monorepo with exclusively @clack/prompts and picocolors (R1, R2, R16) (11132.3734ms)
     ```
5. `pnpm lint` (workspace, after round-2 edit)
   - Exit code: `0`
   - Summary: `Tasks: 5 successful, 5 total` (`Cached: 4 cached, 5 total`, `@carlos-olcina/ia:lint` executed fresh)
6. `pnpm check-types` (workspace, after round-2 edit)
   - Exit code: `0`
   - Summary: `Tasks: 5 successful, 5 total` (`Cached: 4 cached, 5 total`, `@carlos-olcina/ia:check-types` executed fresh)
7. `pnpm test` (workspace, after round-2 edit and `spec_author` EARS fix)
   - Exit code: `1` (solely due to the 3 pre-existing out-of-scope CRLF baseline failures in `@repo/agent-conf:test`)
   - Summary: `Tasks: 4 successful, 6 total` (`Cached: 3 cached, 6 total`, `Failed: @repo/agent-conf#test`; Turbo stopped `@carlos-olcina/ia:test` because `@repo/agent-conf#test` exited `1`, while `@carlos-olcina/ia:build` succeeded with `Built @carlos-olcina/ia: bundled 63 template files across 9 platforms.`)
   - `@repo/agent-conf:test` exact counts:
     ```text
     ℹ tests 39
     ℹ suites 10
     ℹ pass 36
     ℹ fail 3
     ℹ cancelled 0
     ℹ skipped 0
     ℹ todo 0
     ℹ duration_ms 18956.1048
     ```
   - `packages/agent-conf/tests/dogfooding-repo.test.ts` result: `3/3` PASS with ZERO `SPEC_*` errors:
     ```text
     ✔ synchronizes all 9 dot-prefixed platforms plus root entry files and passes canonical project validation while preserving Turborepo managed block (R20) (3746.4548ms)
     ✔ documents all 9 dot-free platforms, default leader configuration, and platforms / --platforms options in English in docs/architecture.md and packages/agent-conf/README.md (R21) (5.5263ms)
     ✔ keeps workspace test task and English docs/progress coherent across Olcina-IA (R20) (8.3544ms)
     ```
   - Failing tests in `@repo/agent-conf:test` (all 3 pre-existing CRLF baseline failures in `packages/agent-conf/tests/agents-validation.test.ts`):
     - line `438` (assertion line `519`): `enforces OpenCode V2 schema (rejecting V1 keys, validating mode and V2 permissions object lists) (R12)`
     - line `533` (assertion line `602`): `enforces DeepSeek Harness bundle manifest linkage, hyphenated preset IDs, required plugins, skill plugin rejection, and role tool restrictions (R13, R15)`
     - line `608` (assertion line `746`): `enforces role tool and metadata contracts across Antigravity, Claude Code, Codex, Gemini CLI, Junie, Cursor, and GitHub Copilot (R14)`
8. Stale-reference & scope audit (`git grep -n "olcina-ia" -- packages/cli docs/architecture.md`, `git grep -n -i "provisional" -- packages/cli docs/architecture.md`, `git status --short`)
   - Exit code: `0`
   - Remaining `"olcina-ia"` matches are strictly binary command names (`CLI_BIN_NAMES`, `package.json#bin` / `description`, `README.md` binary usage, `docs/architecture.md` binary docs), the scoped tarball filename `carlos-olcina-ia-0.1.0.tgz`, and negative/binary test assertions.
   - Remaining `"provisional"` matches exist solely in negative test assertions (`doesNotMatch`) and the regex guard inside `packages/cli/tests/package-contract.test.ts`.
   - `git status --short` confirms zero modifications to `packages/agent-conf/`, closed specs (`specs/interactive-cli/`, `specs/client-config-merge/`), or historical progress logs.
