# Tasks — `fix-agent-conf-crlf-tests`

> Executable checklist for `implementer`. Complete each pending `[ ]` task in order, write or update its automated tests, and mark `[x]` once verified.

- [x] T1 Update `packages/agent-conf/tests/helpers.ts` to add `normalizeTestLineEndings`, normalize CRLF and CR line endings to LF in `readFixtureFile`, keep `writeFixtureFile` and `snapshotDirectoryTree` verbatim, and export `FixtureReplacement`, `replaceFixtureText`, and `mutateFixtureFile` throwing explicit `Error` instances on empty, missing, or no-op replacements. (Covers: R1, R2, R3, R4)

- [x] T2 Update all fixture mutations across `packages/agent-conf/tests/agents-validation.test.ts` (default `leader` configuration, OpenCode V2 schema, DeepSeek Harness Cordis patch, cross-platform role tools including Junie and GitHub Copilot, non-English prose, and parity tests) to use `mutateFixtureFile` and `replaceFixtureText` so no unchecked raw `.replace(...)` calls remain. (Covers: R3, R4, R5)

- [x] T3 Update `packages/agent-conf/tests/project-adapter.test.ts` (replacing the raw `.replace(...)` on `AGENTS.md` with `mutateFixtureFile`) and `packages/agent-conf/tests/package-templates.test.ts` (reading `cursor/rules/sdd-leader.mdc` via `readFixtureFile` and asserting `pkgJson.private === true` alongside zero runtime `dependencies`), while leaving `packages/agent-conf/src/**`, static templates, and `packages/agent-conf/package.json` completely unmodified. (Covers: R1, R5, R7, R8)

- [x] T4 Add dedicated line-ending regression tests in `packages/agent-conf/tests/agents-validation.test.ts` verifying `readFixtureFile` LF normalization, verbatim CRLF and LF writes via `writeFixtureFile`, `replaceFixtureText` / `mutateFixtureFile` execution on raw CRLF and LF inputs and `Error` throwing on empty, missing, or no-op targets, and identical `validateHarness` pass/fail behavior on explicit CRLF and LF disk fixtures for OpenCode V2, DSH, Junie, and GitHub Copilot. (Covers: R1, R2, R3, R4, R6)

- [x] T5 Run `pnpm exec prettier --check "packages/agent-conf/tests/**/*.ts"`, `pnpm lint`, `pnpm check-types`, `pnpm build`, uncached `pnpm --filter @repo/agent-conf test`, `pnpm test`, and `node packages/agent-conf/dist/cli.js --mode project --root . --canonical-root packages/agent-conf`, confirming zero changes outside `packages/agent-conf/tests/**`, `specs/fix-agent-conf-crlf-tests/**`, `feature_list.json`, and `progress/**` and all checks passing cleanly. (Covers: R5, R6, R7, R8)
