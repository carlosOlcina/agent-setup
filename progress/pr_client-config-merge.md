# Pull Request Record — `client-config-merge`

- **Feature:** `client-config-merge`
- **PR URL:** https://github.com/carlosOlcina/agent-setup/pull/5
- **PR Title:** `feat(cli): add non-destructive per-platform client config merge system`
- **Head Branch:** `feat/client-config-merge` (created from `main` at `fdaae95`)
- **Base Branch:** `main`
- **Reviewer Verdict:** `APPROVED` (`progress/review_client-config-merge.md`)
- **Specification:** `specs/client-config-merge/{requirements.md, design.md, tasks.md}` (`R1`–`R19`, `T1`–`T10`)

## Atomic Commits (Chronological Order)

| Short Hash    | Conventional Commit Message                                               |
| ------------- | ------------------------------------------------------------------------- |
| `38f16a1`     | `feat(agent-conf): allow custom client agents in project validation`      |
| `9214559`     | `feat(cli): add merge contracts, ConfigConflictError, and format mergers` |
| `5940765`     | `feat(cli): implement per-platform merge strategies and auxiliary checks` |
| `03aab9e`     | `feat(cli): default planner, CLI, and TUI to non-destructive merge`       |
| `7524e36`     | `test(cli): add client config merge, conflict, and modularity suites`     |
| `115d3bf`     | `docs(harness): document client-config-merge architecture and CLI usage`  |
| `8aefd9d`     | `docs(client-config-merge): add SDD spec and closeout progress artifacts` |
| _(follow-up)_ | `docs(progress): record PR for client-config-merge`                       |

## Grouping Rationale

1. **`38f16a1` (`packages/agent-conf/src/validators/platforms/{shared.ts,dsh-platform.validator.ts}`, `packages/agent-conf/tests/agents-validation.test.ts`):** Updates `@repo/agent-conf` `project`-mode validation (when `canonicalTemplateRoot` is omitted) to permit non-conflicting custom client agent files under `.<platform>/agents/` and custom Cordis entries/presets in `.dsh/cordis.patch.yml`, while preserving strict 5-agent enforcement in `template` and `canonicalTemplateRoot` modes and rejecting excluded agents (`secure-auditer`, `skill-generator`) and skill references.
2. **`9214559` (`packages/cli/src/{interfaces,errors,validator/parsers.ts,core/merge/*}`):** Isolates contract extensions (`ConflictPolicy`, `PlannedFileAction`, `HarnessInstallPlan.counts`, `PlatformStrategy` merge/auxiliary contracts, `ConfigConflictItem`), `ConfigConflictError`, `@repo/agent-conf` parser wrappers (`validator/parsers.ts`), and modular JSON, TOML, YAML, YAML frontmatter, Markdown/MDC, and SDD agent-collision merge utilities (`core/merge/*`).
3. **`5940765` (`packages/cli/src/core/platforms/{shared.ts,strategies/*.strategy.ts}`):** Implements strategy-owned `mergeContent` and `inspectAuxiliaryFiles` across all nine `PlatformStrategy` modules (`agents`, `claude`, `codex`, `gemini`, `opencode`, `dsh`, `junie`, `cursor`, `github`), including non-destructive root `.claude.json` inspection and preservation when present without creating it when absent.
4. **`03aab9e` (`packages/cli/src/{core/detect/tree.ts,core/plan-paths.util.ts,core/planner.ts,const/help-text.const.ts,cli,cli.ts,ui,index.ts}`):** Wires `"merge"` as the default conflict policy in `planHarnessInstallation`, `initHarness`, `addPlatforms`, non-interactive CLI commands (`--merge` flag), and interactive `@clack/prompts` conflict resolution, adds fail-fast pre-write conflict aggregation throwing `ConfigConflictError` (exit code `1` without stack traces), and exports the new public contracts.
5. **`7524e36` (`packages/cli/tests/**`):** Groups the expanded test suites (`client-merge.test.ts` plus updates to `helpers.ts`, `cli-commands.test.ts`, `installer-managed-blocks.test.ts`, `interactive-flow.test.ts`, `modularity.test.ts`, `platform-strategies.test.ts`, and `programmatic-api.test.ts`) verifying all nine platform merges, `.claude.json` preservation, fail-fast zero-write guarantees (`snapshotDirectoryTree`), CLI flags, and SOLID modularity boundaries.
6. **`115d3bf` (`docs/architecture.md`, `packages/cli/README.md`):** Documents the Strategy-owned non-destructive merge architecture, `--merge` default conflict policy, `ConfigConflictError` behavior, and `@repo/agent-conf` `project`-mode custom client agent validation.
7. **`8aefd9d` (`specs/client-config-merge/*`, `feature_list.json`, `progress/{history.md,impl_client-config-merge.md,review_client-config-merge.md}`):** Records the English EARS specification (`R1`–`R19`, completed tasks `T1`–`T10`), transitions `client-config-merge` to `"done"` in `feature_list.json`, appends the closed session summary to `progress/history.md`, and commits implementation and `APPROVED` review reports.
8. **`docs(progress): record PR for client-config-merge` (`progress/pr_client-config-merge.md`):** Records the PR metadata, atomic commit breakdown, grouping rationale, and verification summary on `feat/client-config-merge`.

## Notes and Verification

- **Hygiene & boundaries:** Confirmed zero unrelated edits, zero secrets or `.env*` files, and zero build artifacts (`dist/`, `node_modules/`, `.turbo/`) were staged or committed. `packages/agent-conf` remained strictly private (`private: true`), zero-runtime-dependency, and read-only.
- **Verification evidence (`progress/review_client-config-merge.md`, `docs/verification.md`):**
  - `pnpm turbo run lint --env-mode=loose --force`: PASS (`5 successful, 5 total`, `0` ESLint warnings/errors)
  - `pnpm turbo run check-types --env-mode=loose --force`: PASS (`5 successful, 5 total`, `0` TypeScript errors)
  - `pnpm turbo run build --env-mode=loose --force`: PASS (`4 successful, 4 total`; `olcina-ia` bundled `63` template files across `9` platforms with zero `@repo/agent-conf` leakage in `dist/**/*.d.ts`)
  - `pnpm turbo run test --filter=olcina-ia --env-mode=loose --force`: PASS (`41/41` tests passed across `10` suites)
  - `pnpm --filter @repo/agent-conf test`: PASS for new `R17` custom-agent/Cordis tests and non-CRLF tests (`36/39` across `10` suites; `3` pre-existing Windows `core.autocrlf=true` CRLF `.replace("\n")` test failures at `packages/agent-conf/tests/agents-validation.test.ts` lines 438, 533, 608 acknowledged at baseline)
  - `node packages/agent-conf/dist/cli.js --mode project --root . --canonical-root packages/agent-conf`: PASS (`Checked files: 75 | Errors: 0 | Warnings: 0`, all `9` platforms valid)
  - `pnpm exec prettier --check --end-of-line auto` on modified source, test, and documentation files: PASS
- **Git & GitHub notices:** Git emitted standard Windows `LF will be replaced by CRLF` advisories on staging (`core.autocrlf=true`; repository objects remain LF), and GitHub reported 39 pre-existing Dependabot alerts on `main` (unrelated to `client-config-merge`).
