# Pull Request Record — `npx-single-binary`

- **Feature:** `npx-single-binary`
- **PR URL:** https://github.com/carlosOlcina/agent-setup/pull/8
- **PR Title:** `feat(cli)!: keep only olcina-ia binary for npx usage`
- **Head Branch:** `feat/npx-single-binary`
- **Base Branch:** `feat/rename-cli-package` (human-confirmed stacked PR on top of PR #7: https://github.com/carlosOlcina/agent-setup/pull/7)
- **Reviewer Verdict:** `APPROVED` (Round 2, `progress/review_npx-single-binary.md`)
- **Specification:** `specs/npx-single-binary/{requirements.md, design.md, tasks.md}` (`R1`–`R17`, `T1`–`T9`)

## Atomic Commits (Chronological Order)

| Short Hash | Conventional Commit Message |
| --- | --- |
| `2fb3f00` | `docs(specs): add SDD specification for npx-single-binary` |
| `2ee1894` | `feat(cli)!: keep only olcina-ia binary for npx usage` |
| `0a5adbd` | `test(cli): verify single olcina-ia binary and isolated npx resolution` |
| `816a71b` | `docs(cli): update README and architecture docs for npx-only usage` |
| `8a6cc08` | `docs(progress): close out npx-single-binary session` |
| _(follow-up)_ | `docs(progress): record PR for npx-single-binary` |

## Grouping Rationale

1. **`2fb3f00` (`specs/npx-single-binary/{requirements.md,design.md,tasks.md}`):** Adds the approved English EARS specification (`R1`–`R17`), design, and completed task checklist (`T1`–`T9`).
2. **`2ee1894` (`packages/cli/package.json`, `packages/cli/src/const/cli-bin-names.const.ts`, `packages/cli/src/const/help-text.const.ts`, `packages/cli/src/ui/prompts.ts`):** Removes the secondary `olcina` binary alias from `packages/cli/package.json` (`bin` set exclusively to `{ "olcina-ia": "./dist/cli.js" }`, singular `description`), narrows `CLI_BIN_NAMES` to `readonly ["olcina-ia"]`, updates `HELP_TEXT` so `npx @carlos-olcina/ia` is the sole `Usage:` line with `Package: @carlos-olcina/ia (binary: olcina-ia)`, and updates both `runInteractiveFlow` outros to instruct `` `npx @carlos-olcina/ia validate` ``. Marked with `!` and a `BREAKING CHANGE:` footer to reflect removal of the `olcina` alias and narrowing of `CLI_BIN_NAMES`.
3. **`0a5adbd` (`packages/cli/tests/{cli-commands,interactive-flow,modularity,pack-standalone,package-contract,programmatic-api}.test.ts`):** Updates all six affected test files to assert the single `olcina-ia` binary, absence of the removed alias, `npx @carlos-olcina/ia` help/outro strings, expanded dynamically constructed stale-alias/bin-key guards with positive/negative regex self-assertions, and hermetic offline `npm exec --offline --no -- @carlos-olcina/ia validate` execution with isolated `npm_config_*`/`PATH`, unlinked non-zero proof, and local `node_modules/.bin/` shim checks.
4. **`816a71b` (`packages/cli/README.md`, `docs/architecture.md`):** Documents `npx @carlos-olcina/ia` as the sole CLI invocation (removing global install examples and the removed alias) and identifies the single `olcina-ia` binary while keeping `@repo/agent-conf` strictly private, zero-runtime-dependency, and read-only.
5. **`8a6cc08` (`feature_list.json`, `progress/{history.md,current.md,impl_npx-single-binary.md,review_npx-single-binary.md}`):** Transitions `npx-single-binary` to `"done"` in `feature_list.json`, appends the closed session summary to `progress/history.md`, resets `progress/current.md`, and records implementation and Round 2 `APPROVED` review reports.
6. **`docs(progress): record PR for npx-single-binary` (`progress/pr_npx-single-binary.md`):** Records PR #8 metadata, stacked base branch, commit history, grouping rationale, and verification notes on `feat/npx-single-binary`.

## Notes and Verification

- **Stacked PR target:** Human-confirmed stacked PR targeting `feat/rename-cli-package` (PR #7, currently `OPEN` targeting `main`). Once PR #7 merges into `main`, PR #8 can be retargeted to `main`.
- **Safety & boundaries:** `npm publish` was **not** executed. `packages/agent-conf` remained untouched (`git diff --stat -- packages/agent-conf` empty; `private: true`, zero runtime dependencies, read-only). Zero secrets, `.env*` files, or build artifacts were committed.
- **Verification evidence (`progress/review_npx-single-binary.md`):**
  - `pnpm --filter @carlos-olcina/ia lint`: PASS (`eslint . --max-warnings 0`, 0 errors, 0 warnings)
  - `pnpm --filter @carlos-olcina/ia check-types`: PASS (`tsc --noEmit`)
  - `pnpm --filter @carlos-olcina/ia build`: PASS (`Built @carlos-olcina/ia: bundled 63 template files across 9 platforms.`)
  - `pnpm --filter @carlos-olcina/ia test`: PASS (`42 pass, 0 fail, 0 skipped, 0 todo`, `10 suites`; `pack-standalone.test.ts` passed in `12726.4611ms`)
  - `pnpm lint` (workspace): PASS (`5 successful, 5 total`)
  - `pnpm check-types` (workspace): PASS (`5 successful, 5 total`)
  - `pnpm test` (workspace): PASS (`6 successful, 6 total` — `@repo/agent-conf`: `42 pass, 0 fail`; `@carlos-olcina/ia`: `42 pass, 0 fail`)
  - `pnpm build` (workspace): PASS (`4 successful, 4 total`)
  - `git diff --stat -- packages/agent-conf`: PASS (empty — zero modifications)
  - Independent Round 2 stub isolation probe: PASS (`UNLINKED_EXIT=1`, `LINKED_EXIT=0`, stub inside temp dir executed directly)
- **Git & GitHub notices:** Git emitted standard Windows `LF will be replaced by CRLF` warnings (`core.autocrlf=true`), and GitHub reported 41 pre-existing Dependabot alerts on the default branch (unrelated to `npx-single-binary`). Note also that PowerShell 5.1 stripped double quotes around `olcina-ia` inside the body/footer of commit `2ee1894` (rendering `[olcina-ia]` cleanly as prose).
