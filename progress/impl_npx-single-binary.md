# Implementation Report — `npx-single-binary`

- **Feature:** `npx-single-binary` (status remains `in_progress`, awaiting `reviewer` and human acceptance gate)
- **Date:** 2026-12-16
- **Agent:** `implementer` (first pass)
- **Spec:** `specs/npx-single-binary/{requirements.md,design.md,tasks.md}`

## Tasks Completed

- `[x] T1`–`[x] T9` completed in order in `specs/npx-single-binary/tasks.md`.

## Files Modified

- `packages/cli/package.json` — set `"bin"` exclusively to `{ "olcina-ia": "./dist/cli.js" }` (removed secondary `"olcina"` alias) and updated `"description"` to `"Interactive multi-platform Spec Driven Development (SDD) harness CLI and library (binary: olcina-ia)."`, preserving `"name"`, `"version"`, `"private"`, `"type"`, `"license"`, `"publishConfig"`, `"engines"`, `"keywords"`, `"files"`, `"exports"`, `"scripts"`, runtime `"dependencies"` (`@clack/prompts`, `picocolors` only), and `"devDependencies"`.
- `packages/cli/src/const/cli-bin-names.const.ts` — narrowed `CLI_BIN_NAMES` to `["olcina-ia"] as const` with singular JSDoc comment; confirmed `packages/cli/src/const/index.ts` and `packages/cli/src/index.ts` continue re-exporting `CLI_BIN_NAMES`.
- `packages/cli/src/const/help-text.const.ts` — kept direct sibling imports (`./agent-platforms.const.js`, `./cli-bin-names.const.js`, `./package-name.const.js`), destructured `const [PRIMARY_BIN] = CLI_BIN_NAMES;`, set `Usage:` to sole line `npx ${PACKAGE_NAME} [init|add|validate] [target-dir] [options]`, and set header line to `Package: ${PACKAGE_NAME} (binary: ${PRIMARY_BIN})`.
- `packages/cli/src/ui/prompts.ts` — removed unused `CLI_BIN_NAMES` import and `primaryBin` variable; updated both validation-error and success completion outros to instruct users to run `` `npx ${PACKAGE_NAME} validate` ``.
- `packages/cli/README.md` — documented `npx @carlos-olcina/ia` as the sole CLI invocation, replaced `## Installation` with Node >= 24 + `npx @carlos-olcina/ia init` (prose states "without global installation" without using global install command strings), replaced `## CLI Usage` with `npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]`, identified the single `olcina-ia` binary, and retained the `@repo/agent-conf` strictly private, zero-runtime-dependency, read-only boundary.
- `docs/architecture.md` — updated `packages/cli/` tree comment and Architectural Principle #2 to describe `@carlos-olcina/ia` exposing the single `olcina-ia` binary for `npx @carlos-olcina/ia` usage, removed the `"olcina"` alias, and preserved all `@repo/agent-conf` boundary statements.
- `packages/cli/tests/modularity.test.ts` — replaced dual `bin` assertions with `assert.deepEqual(cliPkg.bin, { "olcina-ia": "./dist/cli.js" });`, keeping all SOLID modularity checks intact.
- `packages/cli/tests/programmatic-api.test.ts` — updated `CLI_BIN_NAMES` assertion to `["olcina-ia"]`.
- `packages/cli/tests/cli-commands.test.ts` — verified `Usage:` contains exclusively `  npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]`, verified `Package: @carlos-olcina/ia (binary: olcina-ia)`, rejected bare `olcina-ia` and bare `@carlos-olcina/ia` usage lines, and rejected standalone removed-alias tokens and global-install commands via dynamically constructed regexes.
- `packages/cli/tests/interactive-flow.test.ts` — updated completion and validation-error outro assertions to require `` `npx @carlos-olcina/ia validate` `` and reject `` `olcina-ia validate` `` and standalone removed-alias tokens; renamed the validation-error outro test title accordingly.
- `packages/cli/tests/package-contract.test.ts` — asserted exclusive `bin` entry, singular `description` (`binary: olcina-ia`, no `binaries`, no removed alias), `npx`-only `README.md` and `docs/architecture.md` contracts with `@repo/agent-conf` boundaries, and added dynamically constructed word-boundary-safe stale removed-alias and global-install guards across active non-test files plus expanded removed-alias bin-key (`REMOVED_ALIAS_BIN_KEY_PATTERN` matching quoted keys, unquoted keys, dot/optional-dot access, and bracket/optional-chaining bracket access, with positive/negative regex self-assertions) and command-invocation guards across `packages/cli/tests/**` without self-matching.
- `packages/cli/tests/pack-standalone.test.ts` — extracted `resolveNpmCliJs()`, `dirContainsCliBinary()`, `buildIsolatedNpmEnv()`, `createLocalBinShims()`, and `runNpmCommand()`. Asserted `packedPkg.bin` deep-equals `{ "olcina-ia": "./dist/cli.js" }` with non-literal `Object.hasOwn` check rejecting the removed alias, executed `init`, `add`, and `validate` outside the monorepo via the single `olcina-ia` binary, isolated `npm_config_cache`/`npm_config_prefix`/`npm_config_userconfig`/`npm_config_globalconfig` under `isolatedDir` (stripping inherited `npm_config_*` and duplicate `PATH`/`Path` casing plus any `PATH` directory containing global npm or `olcina-ia`/removed-alias binaries), confirmed offline `npm exec --offline --no -- @carlos-olcina/ia validate --root <targetRepoCli> --json` fails non-zero when `node_modules/.bin` is absent (proving zero global/monorepo leakage), populated `isolatedDir/node_modules/.bin/` strictly from `packedPkg.bin` pointing into `unpackedPkgDir` (Windows `.cmd` shim / POSIX executable symlink), unconditionally asserted `node_modules/.bin/` contains the `olcina-ia` shim targeting `unpackedPkgDir/dist/cli.js` (not `CLI_PACKAGE_ROOT`) and zero removed-alias shims, and re-ran offline `npm exec --offline --no -- @carlos-olcina/ia validate --root <targetRepoCli> --json` verifying exit code `0` with valid JSON `ValidationResult` (`valid: true`, `checkedPlatforms: ["claude", "cursor", "github"]`).
- `specs/npx-single-binary/tasks.md` — checked off `T1`–`T9`.
- `progress/current.md` — updated live progress log and next step.

## Files Created

- `progress/impl_npx-single-binary.md` (this report)

## Files Deleted

- None.

## Files Verified Unmodified

- `packages/cli/src/ui/banner.ts`, `packages/cli/src/ui/report.ts`, `packages/cli/src/cli.ts`, `packages/cli/src/const/index.ts`, `packages/cli/src/index.ts`, `packages/cli/scripts/build.mjs` — zero references to removed alias or stale `CLI_BIN_NAMES` tuple assumptions.
- `packages/agent-conf/**` — `git diff --stat -- packages/agent-conf` produced empty output (zero modifications).
- `feature_list.json` — left at `"status": "in_progress"` (first pass, not marked `done`).

## Requirement Traceability (`R1`–`R17` → Automated Tests)

| Req | Test File | Test Case Name(s) |
| --- | --- | --- |
| R1 | `packages/cli/tests/package-contract.test.ts`; `packages/cli/tests/modularity.test.ts`; `packages/cli/tests/pack-standalone.test.ts` | `"declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)"`; `"removes legacy monoliths and preserves decomposed SRP modules, DRY fs.util reuse, and public exports/binary (R1, R4, R18, R27, R30, R31)"`; `"packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)"` |
| R2 | `packages/cli/tests/package-contract.test.ts` | `"declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)"` |
| R3 | `packages/cli/tests/package-contract.test.ts`; `packages/cli/tests/pack-standalone.test.ts` | `"declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)"`; `"packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)"` |
| R4 | `packages/cli/tests/programmatic-api.test.ts`; `packages/cli/tests/modularity.test.ts` | `"exports all documented constants, functions, and error classes (R18)"`; `"removes legacy monoliths and preserves decomposed SRP modules, DRY fs.util reuse, and public exports/binary (R1, R4, R18, R27, R30, R31)"`; `"isolates all CLI and harness constants in src/const/*.const.ts with barrel src/const/index.ts and zero circular imports across src/ (R18, R27, R30)"` |
| R5 | `packages/cli/tests/cli-commands.test.ts` | `"prints help and version cleanly with exit code 0 (R15)"` |
| R6 | `packages/cli/tests/cli-commands.test.ts` | `"prints help and version cleanly with exit code 0 (R15)"` |
| R7 | `packages/cli/tests/interactive-flow.test.ts` | `"runs interactive init with colored banner, spinners, 9-platform (detected) hints, command validation, managed-block conflict prompt, and colored report (R5, R7, R10, R12, R14)"` |
| R8 | `packages/cli/tests/interactive-flow.test.ts` | `"uses npx @carlos-olcina/ia validate hint in interactive validation-error outro (R9)"` |
| R9 | `packages/cli/tests/cli-commands.test.ts`; `packages/cli/tests/programmatic-api.test.ts`; `packages/cli/tests/modularity.test.ts` | `"executes default init, add, validate, --dry-run, --no-validate, --skip-existing, --overwrite, and --json deterministically (R14, R15, R16)"`; `"rejects invalid flags, platform tokens, conflicting options, missing add platforms, and non-TTY interactive invocations with exit code 2 and zero disk writes (R17)"`; `"supports --merge and default merge non-interactively and exits with status 1 without stack traces on ConfigConflictError (R2, R4, R13, R15, R16)"`; `"exports all documented constants, functions, and error classes (R18)"`; `"removes legacy monoliths and preserves decomposed SRP modules, DRY fs.util reuse, and public exports/binary (R1, R4, R18, R27, R30, R31)"` |
| R10 | `packages/cli/tests/package-contract.test.ts` | `"declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)"`; `"documents packages/cli (@carlos-olcina/ia), single olcina-ia binary, and bundling boundary in English in root docs/architecture.md without stale active references (R11, R17)"` |
| R11 | `packages/cli/tests/package-contract.test.ts` | `"documents packages/cli (@carlos-olcina/ia), single olcina-ia binary, and bundling boundary in English in root docs/architecture.md without stale active references (R11, R17)"` |
| R12 | `packages/cli/tests/package-contract.test.ts` | `"keeps @repo/agent-conf strictly internal, zero-dependency, and read-only (R3)"` |
| R13 | `packages/cli/tests/pack-standalone.test.ts` | `"packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)"` |
| R14 | `packages/cli/tests/pack-standalone.test.ts` | `"packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)"` |
| R15 | `packages/cli/tests/package-contract.test.ts`; `packages/cli/tests/modularity.test.ts`; `packages/cli/tests/programmatic-api.test.ts`; `packages/cli/tests/cli-commands.test.ts`; `packages/cli/tests/interactive-flow.test.ts`; `packages/cli/tests/pack-standalone.test.ts` | `"declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)"`; `"documents packages/cli (@carlos-olcina/ia), single olcina-ia binary, and bundling boundary in English in root docs/architecture.md without stale active references (R11, R17)"`; `"removes legacy monoliths and preserves decomposed SRP modules, DRY fs.util reuse, and public exports/binary (R1, R4, R18, R27, R30, R31)"`; `"exports all documented constants, functions, and error classes (R18)"`; `"prints help and version cleanly with exit code 0 (R15)"`; `"runs interactive init with colored banner, spinners, 9-platform (detected) hints, command validation, managed-block conflict prompt, and colored report (R5, R7, R10, R12, R14)"`; `"uses npx @carlos-olcina/ia validate hint in interactive validation-error outro (R9)"`; `"packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)"` |
| R16 | `packages/cli/tests/modularity.test.ts`; `packages/cli/tests/programmatic-api.test.ts` | `"enforces <= 250 lines across behavioral, constant, and error modules and <= 8 functions per file across packages/cli/src (R27, R30, R31)"`; `"isolates exported and shared interfaces in src/interfaces/ and re-exports contracts via src/index.ts without @repo/agent-conf leakage (R18, R28)"`; `"isolates all CLI and harness constants in src/const/*.const.ts with barrel src/const/index.ts and zero circular imports across src/ (R18, R27, R30)"`; `"isolates all custom error classes in src/errors/*.error.ts with barrel src/errors/index.ts and zero circular imports across src/ (R18, R27, R31)"`; `"enforces Map-backed per-platform Strategy registry, direct leaf SDD_AGENTS import, and planner delegation without circular imports (R27, R28, R29, R30)"`; `"emits declaration files (.d.ts) completely free of @repo/agent-conf imports (R18, R20)"` |
| R17 | `packages/cli/tests/package-contract.test.ts` | `"documents packages/cli (@carlos-olcina/ia), single olcina-ia binary, and bundling boundary in English in root docs/architecture.md without stale active references (R11, R17)"` |

## Verification Results (Executed After Review-Fix Edits)

1. `pnpm --filter @carlos-olcina/ia lint; ... pnpm --filter @carlos-olcina/ia check-types; ... pnpm --filter @carlos-olcina/ia build; ... pnpm --filter @carlos-olcina/ia test`
   - Exit code: `0` (Duration: `23s`)
   - `eslint . --max-warnings 0`: passed (`0` errors, `0` warnings)
   - `tsc --noEmit`: passed
   - `node scripts/build.mjs`: `Built @carlos-olcina/ia: bundled 63 template files across 9 platforms.`
   - `node --test`: `tests 42 | suites 10 | pass 42 | fail 0 | skipped 0 | todo 0 | duration_ms 12208.573` (including standalone `npm pack` + single `olcina-ia` binary + isolated offline `npm exec` leakage check and `.bin` shim check + isolated ESM API test in `11591.5015ms`)
2. `pnpm lint; ... pnpm check-types; ... pnpm test; ... pnpm build`
   - Exit code: `0` (Duration: `27s`)
   - `turbo run lint`: `5 successful, 5 total` (`4 cached, 5 total`, `Time: 4.165s`)
   - `turbo run check-types`: `5 successful, 5 total` (`4 cached, 5 total`, `Time: 1.512s`)
   - `turbo run test`: `6 successful, 6 total` (`4 cached, 6 total`, `Time: 15.38s`) — `@repo/agent-conf`: `42 pass, 0 fail`; `@carlos-olcina/ia`: `42 pass, 0 fail` (`duration_ms 11593.9687`)
   - `turbo run build`: `4 successful, 4 total` (`4 cached, 4 total`, `Time: 102ms`) — `web`, `docs`, `@repo/agent-conf`, `@carlos-olcina/ia` (`bundled 63 template files across 9 platforms`)

## Stale-Reference Audit & Workspace Check

- Active non-test files (`packages/cli/package.json`, `packages/cli/tsconfig.json`, `packages/cli/scripts/build.mjs`, `packages/cli/README.md`, `docs/architecture.md`, `packages/cli/src/**`): `NON_TEST_HITS=0` (checked word-boundary-safe removed alias regex and global install regex).
- Active test files (`packages/cli/tests/**`): `TEST_HITS=0` (checked removed alias bin-key regex and removed alias command-invocation regex).
- Additional repo directories (`docs/`, `apps/`, `packages/agent-conf/`, `packages/ui/`, `packages/eslint-config/`, `packages/typescript-config/`, excluding `node_modules`, `.next`, `dist`, `.turbo`, binary/buildinfo assets): `EXTRA_HITS=0`.
- `git diff --stat -- packages/agent-conf`: empty (no changes to `packages/agent-conf/`).
- `git status --short`:
  - Modified: `docs/architecture.md`, `feature_list.json`, `packages/cli/README.md`, `packages/cli/package.json`, `packages/cli/src/const/cli-bin-names.const.ts`, `packages/cli/src/const/help-text.const.ts`, `packages/cli/src/ui/prompts.ts`, `packages/cli/tests/cli-commands.test.ts`, `packages/cli/tests/interactive-flow.test.ts`, `packages/cli/tests/modularity.test.ts`, `packages/cli/tests/pack-standalone.test.ts`, `packages/cli/tests/package-contract.test.ts`, `packages/cli/tests/programmatic-api.test.ts`, `progress/current.md`
  - Untracked: `specs/npx-single-binary/`, `progress/impl_npx-single-binary.md`, `progress/review_npx-single-binary.md`
- No branch switch, commit, push, or `npm publish` was executed.

## Notes / Deviations

- None. Every task `T1`–`T9` and all three `reviewer` `CHANGES_REQUESTED` items from `progress/review_npx-single-binary.md` are resolved faithfully per `specs/npx-single-binary/design.md`.
- Note on `pack-standalone.test.ts` (corrected after review): On the first pass, `npm exec --offline --no -- @carlos-olcina/ia validate --root <targetRepoCli> --json` had falsely succeeded by falling back to a global `PATH` shim (`olcina-ia.cmd` linked to the monorepo) because `isolatedDir/node_modules/.bin` did not exist. After isolating `npm_config_cache`, `npm_config_prefix`, `npm_config_userconfig`, `npm_config_globalconfig`, and `PATH` (handling Windows `PATH`/`Path` casing and stripping inherited `npm_config_*` and external `olcina-ia`/removed-alias dirs), the test now verifies that unlinked `npm exec --offline --no` fails non-zero, creates `isolatedDir/node_modules/.bin/` strictly from `packedPkg.bin` targeting `unpackedPkgDir/dist/cli.js` (Windows `.cmd` shim / POSIX symlink), unconditionally asserts the `olcina-ia` shim target and absence of any removed-alias shim, and confirms `npm exec --offline --no -- @carlos-olcina/ia validate --root <targetRepoCli> --json` succeeds with exit code `0` and valid JSON (`valid: true`, `checkedPlatforms: ["claude", "cursor", "github"]`).
