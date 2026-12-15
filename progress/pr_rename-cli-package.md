# Pull Request Record — `rename-cli-package`

- **Feature:** `rename-cli-package`
- **PR URL:** https://github.com/carlosOlcina/agent-setup/pull/7
- **PR Title:** `feat(cli): rename npm package to @carlos-olcina/ia`
- **Head Branch:** `feat/rename-cli-package` (rebased onto `origin/main` at `f99de4e`, including merged PR #6 `feat/fix-agent-conf-crlf-tests`)
- **Base Branch:** `main`
- **Reviewer Verdict:** `APPROVED` (Round 2, `progress/review_rename-cli-package.md`)
- **Specification:** `specs/rename-cli-package/{requirements.md, design.md, tasks.md}` (`R1`–`R18`, `T1`–`T8`)

## Atomic Commits (Chronological Order)

| Short Hash | Conventional Commit Message |
| --- | --- |
| `63249af` | `docs(specs): add SDD specification for rename-cli-package` |
| `121a60a` | `feat(cli): rename npm package to @carlos-olcina/ia` |
| `d1b3b81` | `test(cli): update tests and standalone pack checks for @carlos-olcina/ia` |
| `a6c7c6f` | `docs(cli): update README and architecture docs for @carlos-olcina/ia` |
| `ae38974` | `docs(progress): close out rename-cli-package session` |
| _(follow-up)_ | `docs(progress): record PR for rename-cli-package` |

## Grouping Rationale

1. **`63249af` (`specs/rename-cli-package/{requirements.md,design.md,tasks.md}`):** Adds the approved English EARS specification (`R1`–`R18`), design, and completed task checklist (`T1`–`T8`).
2. **`121a60a` (`packages/cli/package.json`, `packages/cli/tsconfig.json`, `packages/cli/scripts/build.mjs`, `packages/cli/src/**`):** Renames the npm package to `@carlos-olcina/ia` (`publishConfig.access: "public"`, `version: "0.1.0"`, `MIT`, exclusive `@clack/prompts` and `picocolors` runtime dependencies), preserves `olcina-ia` and `olcina` binaries unchanged, updates `PACKAGE_NAME`, `CLI_BIN_NAMES` comments, `HELP_TEXT`, `cli.ts`, `ui/{banner,prompts}.ts`, `scripts/build.mjs` build log, and `tsconfig.json` path alias, and removes provisional package-name wording.
3. **`d1b3b81` (`packages/cli/tests/**`):** Updates all 11 test and helper files to import from `"@carlos-olcina/ia"`, tightens `R6`/`R7`/`R9`/`R10` assertions, adds a stale active package-name reference guard in `package-contract.test.ts`, preserves all 7 SOLID modularity invariants in `modularity.test.ts`, and updates `pack-standalone.test.ts` to verify `carlos-olcina-ia-0.1.0.tgz` unpacked into `node_modules/@carlos-olcina/ia`.
4. **`a6c7c6f` (`packages/cli/README.md`, `docs/architecture.md`):** Documents scoped `@carlos-olcina/ia` installation/import usage, `olcina-ia`/`olcina` binaries, and the strictly private, zero-runtime-dependency, read-only `@repo/agent-conf` boundary.
5. **`ae38974` (`feature_list.json`, `progress/{history.md,impl_rename-cli-package.md,review_rename-cli-package.md}`):** Transitions `rename-cli-package` to `"done"` in `feature_list.json`, appends the closed session summary to `progress/history.md` (preserving the merged `fix-agent-conf-crlf-tests` entry chronologically), and records implementation and Round 2 `APPROVED` review reports.
6. **`docs(progress): record PR for rename-cli-package` (`progress/pr_rename-cli-package.md`):** Records PR #7 metadata, commit history, grouping rationale, and verification notes on `feat/rename-cli-package`.

## Notes and Verification

- **Rebase conflict resolution:** Rebased `feat/rename-cli-package` onto `origin/main` (`f99de4e`, merged PR #6 `feat/fix-agent-conf-crlf-tests`). Resolved expected append conflicts in `feature_list.json` and `progress/history.md` by preserving both `fix-agent-conf-crlf-tests` and `rename-cli-package` entries in chronological order; validated `feature_list.json` JSON syntax and confirmed zero conflict markers remain.
- **Safety & boundaries:** `npm publish` was **not** executed. `packages/agent-conf` remained untouched (`private: true`, zero runtime dependencies, read-only). `olcina-ia` and `olcina` binary names remain intact. Zero secrets, `.env*` files, or build artifacts were committed.
- **Verification evidence (`progress/review_rename-cli-package.md`, recorded prior to rebase):**
  - `validateHarness({ rootDir: process.cwd(), mode: "project" })`: PASS (`valid: true`, `0` errors, `0` warnings)
  - `pnpm --filter @carlos-olcina/ia build`: PASS (`Built @carlos-olcina/ia: bundled 63 template files across 9 platforms.`)
  - `pnpm --filter @carlos-olcina/ia lint`: PASS (`eslint . --max-warnings 0`, `0` errors, `0` warnings)
  - `pnpm --filter @carlos-olcina/ia check-types`: PASS (`tsc --noEmit`, `0` errors)
  - `pnpm --filter @carlos-olcina/ia test`: PASS (`42/42` across `10` suites; `pack-standalone.test.ts` passed)
  - `pnpm lint` (workspace): PASS (`5/5`, `--max-warnings 0`)
  - `pnpm check-types` (workspace): PASS (`5/5`, `0` errors)
  - `pnpm --filter @repo/agent-conf test`: `36/39` prior to rebase (`dogfooding-repo.test.ts` `3/3` PASS; the 3 pre-existing out-of-scope CRLF failures in `packages/agent-conf/tests/agents-validation.test.ts` were resolved in merged PR #6, now included via rebase onto `origin/main`).
- **Git & GitHub notices:** Git emitted standard Windows `LF will be replaced by CRLF` warnings (`core.autocrlf=true`), and GitHub reported 41 pre-existing Dependabot alerts on the default branch (unrelated to `rename-cli-package`).
