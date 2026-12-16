# Review — feature npx-single-binary

**Verdict:** APPROVED (Round 2)

## Round 1 Findings Resolution

1. **`packages/cli/tests/pack-standalone.test.ts` (R14, R15) — RESOLVED:**
   - `buildIsolatedNpmEnv` (`lines 110–188`) isolates `npm_config_cache`, `npm_config_prefix`, `npm_config_userconfig`, and `npm_config_globalconfig` under `isolatedDir` (cleaned up in `finally`), strips all inherited `npm_config_*` and `PATH`/`Path` entries (avoiding Windows duplicate casing), and excludes global npm prefix, `%APPDATA%\npm`, and any `PATH` directory containing `olcina-ia` or the removed alias (`dirContainsCliBinary`, `lines 96–108`).
   - Lines `418–447` assert `isolatedPath` contains no external binary, assert `node_modules/.bin` is absent, and verify unlinked `npm exec --offline --no -- @carlos-olcina/ia validate --root <targetRepoCli> --json` exits non-zero (proving zero global/monorepo leakage).
   - `createLocalBinShims` (`lines 190–216`) verifies path containment inside `unpackedPkgDir` and creates local `node_modules/.bin/` shims strictly from `packedPkg.bin` (Windows `.cmd` invoking `process.execPath` / POSIX executable symlink).
   - Lines `450–484` assert unconditionally that `dotBinDir` exists, contains the `olcina-ia` shim targeting `binOlcinaIa` (and not `CLI_PACKAGE_ROOT`), and contains zero removed-alias shims.
   - Lines `486–512` run `npm exec --offline --no -- @carlos-olcina/ia validate --root <targetRepoCli> --json` in `isolatedNpmEnv` and assert exit code `0`, `valid: true`, and `checkedPlatforms: ["claude", "cursor", "github"]`.
   - Independently corroborated during Round 2 review with a temp stub `dist/cli.js`: unlinked execution failed with exit code `1` and linked execution ran the temp stub with exit code `0`.

2. **`packages/cli/tests/package-contract.test.ts` (R17) — RESOLVED:**
   - `REMOVED_ALIAS_BIN_KEY_PATTERN` (`lines 45–47`) now matches quoted keys, unquoted keys (`{ olcina: ... }`), dot/optional-dot access (`bin.olcina`, `bin?.olcina`), and bracket/optional-chaining bracket access (`bin["olcina"]`, `bin?.["olcina"]`), backed by explicit positive and negative self-assertions (`lines 271–301`). Passes all files in `packages/cli/tests/**` with zero false positives on `olcina-ia` / `carlos-olcina-ia-0.1.0.tgz` and zero self-matching.

3. **`progress/impl_npx-single-binary.md` — RESOLVED:**
   - Line `25` and line `94` now accurately describe the Round 1 leakage defect, the isolated `npm_config_*` / `PATH` / `.bin` shim design, and the Round 2 verification results.

## Requirements ↔ Tests Traceability

- R1: [x] covered by `packages/cli/tests/package-contract.test.ts` → `"declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)"`, `packages/cli/tests/modularity.test.ts` → `"removes legacy monoliths and preserves decomposed SRP modules, DRY fs.util reuse, and public exports/binary (R1, R4, R18, R27, R30, R31)"`, and `packages/cli/tests/pack-standalone.test.ts` → `"packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)"`
- R2: [x] covered by `packages/cli/tests/package-contract.test.ts` → `"declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)"`
- R3: [x] covered by `packages/cli/tests/package-contract.test.ts` → `"declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)"` and `packages/cli/tests/pack-standalone.test.ts` → `"packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)"`
- R4: [x] covered by `packages/cli/tests/programmatic-api.test.ts` → `"exports all documented constants, functions, and error classes (R18)"` and `packages/cli/tests/modularity.test.ts` → `"removes legacy monoliths and preserves decomposed SRP modules, DRY fs.util reuse, and public exports/binary (R1, R4, R18, R27, R30, R31)"` (emitted `packages/cli/dist/const/cli-bin-names.const.d.ts` verified as `export declare const CLI_BIN_NAMES: readonly ["olcina-ia"];`)
- R5: [x] covered by `packages/cli/tests/cli-commands.test.ts` → `"prints help and version cleanly with exit code 0 (R15)"`
- R6: [x] covered by `packages/cli/tests/cli-commands.test.ts` → `"prints help and version cleanly with exit code 0 (R15)"`
- R7: [x] covered by `packages/cli/tests/interactive-flow.test.ts` → `"runs interactive init with colored banner, spinners, 9-platform (detected) hints, command validation, managed-block conflict prompt, and colored report (R5, R7, R10, R12, R14)"`
- R8: [x] covered by `packages/cli/tests/interactive-flow.test.ts` → `"uses npx @carlos-olcina/ia validate hint in interactive validation-error outro (R9)"`
- R9: [x] covered by `packages/cli/tests/cli-commands.test.ts`, `packages/cli/tests/programmatic-api.test.ts`, and `packages/cli/tests/modularity.test.ts`
- R10: [x] covered by `packages/cli/tests/package-contract.test.ts` → `"declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)"`
- R11: [x] covered by `packages/cli/tests/package-contract.test.ts` → `"documents packages/cli (@carlos-olcina/ia), single olcina-ia binary, and bundling boundary in English in root docs/architecture.md without stale active references (R11, R17)"`
- R12: [x] covered by `packages/cli/tests/package-contract.test.ts` → `"keeps @repo/agent-conf strictly internal, zero-dependency, and read-only (R3)"` (and `git diff --stat -- packages/agent-conf` is empty)
- R13: [x] covered by `packages/cli/tests/pack-standalone.test.ts` → `"packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)"`
- R14: [x] covered by `packages/cli/tests/pack-standalone.test.ts` → `"packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)"` (isolated env, unlinked non-zero proof, local `.bin` shim target check, offline `npm exec --offline --no -- @carlos-olcina/ia validate --root <targetRepoCli> --json` exit `0` + valid JSON)
- R15: [x] covered across `packages/cli/tests/package-contract.test.ts`, `packages/cli/tests/modularity.test.ts`, `packages/cli/tests/programmatic-api.test.ts`, `packages/cli/tests/cli-commands.test.ts`, `packages/cli/tests/interactive-flow.test.ts`, and `packages/cli/tests/pack-standalone.test.ts`
- R16: [x] covered by `packages/cli/tests/modularity.test.ts` (all 7 tests passing) and `packages/cli/tests/programmatic-api.test.ts` → `"emits declaration files (.d.ts) completely free of @repo/agent-conf imports (R18, R20)"`
- R17: [x] covered by `packages/cli/tests/package-contract.test.ts` → `"documents packages/cli (@carlos-olcina/ia), single olcina-ia binary, and bundling boundary in English in root docs/architecture.md without stale active references (R11, R17)"` (with expanded `REMOVED_ALIAS_BIN_KEY_PATTERN` and positive/negative regex self-assertions)

## Completed Tasks

- T1: [x]
- T2: [x]
- T3: [x]
- T4: [x]
- T5: [x]
- T6: [x]
- T7: [x]
- T8: [x]
- T9: [x]

## Verification Run

- `pnpm --filter @carlos-olcina/ia lint`: PASS (`eslint . --max-warnings 0`, 0 errors, 0 warnings)
- `pnpm --filter @carlos-olcina/ia check-types`: PASS (`tsc --noEmit`)
- `pnpm --filter @carlos-olcina/ia build`: PASS (`Built @carlos-olcina/ia: bundled 63 template files across 9 platforms.`)
- `pnpm --filter @carlos-olcina/ia test`: PASS (`42 pass, 0 fail, 0 skipped, 0 todo`, `10 suites`, `duration_ms 13233.4211`; `pack-standalone.test.ts` passed in `12726.4611ms`)
- `pnpm lint`: PASS (`5 successful, 5 total`, `5 cached, 5 total`)
- `pnpm check-types`: PASS (`5 successful, 5 total`, `5 cached, 5 total`)
- `pnpm test`: PASS (`6 successful, 6 total`, `6 cached, 6 total` — `@repo/agent-conf`: `42 pass, 0 fail`; `@carlos-olcina/ia`: `42 pass, 0 fail`)
- `pnpm build`: PASS (`4 successful, 4 total`, `4 cached, 4 total`)
- `git diff --stat -- packages/agent-conf`: PASS (empty — zero modifications)
- Independent Round 2 stub isolation probe: PASS (`UNLINKED_EXIT=1`, `LINKED_EXIT=0`, stub inside temp dir executed directly)

## Checkpoints

- C1: [x]
- C2: [x]
- C3: [x]
- C4: [x]
- C5: [x] (pending closeout after human sign-off)
- C6: [x]

## Required Changes

None.
