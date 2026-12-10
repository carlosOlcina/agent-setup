# Review — feature fix-agent-conf-crlf-tests

**Verdict:** APPROVED

## Requirements ↔ Tests Traceability

- R1: [x] covered by `packages/agent-conf/tests/agents-validation.test.ts` → `normalizes CRLF and CR line endings in readFixtureFile while preserving verbatim line endings in writeFixtureFile and snapshotDirectoryTree (R1, R2)` (`helpers.ts:74-78`, `agents-validation.test.ts:819-855`); also exercised in `packages/agent-conf/tests/package-templates.test.ts:184` → `rejects dot-prefixed dirs across all 9 platforms, skills dirs, stack coupling in new platform templates, missing placeholders, and non-English prose in template mode (R4, R15, R16)`
- R2: [x] covered by `packages/agent-conf/tests/agents-validation.test.ts` → `normalizes CRLF and CR line endings in readFixtureFile while preserving verbatim line endings in writeFixtureFile and snapshotDirectoryTree (R1, R2)` (`helpers.ts:64-72,428-455`, `agents-validation.test.ts:826-846`) and `produces identical validateHarness pass and role-tool failure results on explicit CRLF and LF disk fixtures for OpenCode V2, DSH, Junie, and GitHub Copilot (R2, R6, R8)` (`agents-validation.test.ts:989-1001`)
- R3: [x] covered by `packages/agent-conf/tests/agents-validation.test.ts` → `executes checked replacements in replaceFixtureText and mutateFixtureFile across LF, CRLF, and CR inputs and throws explicit Errors on empty, missing, or no-op targets (R3, R4)` (`helpers.ts:83-146`, `agents-validation.test.ts:857-928`)
- R4: [x] covered by `packages/agent-conf/tests/agents-validation.test.ts` → `executes checked replacements in replaceFixtureText and mutateFixtureFile across LF, CRLF, and CR inputs and throws explicit Errors on empty, missing, or no-op targets (R3, R4)` (`helpers.ts:92-115,127-143`, `agents-validation.test.ts:891-954`, asserting `Error` throws on empty patterns, empty replacement lists, missing/non-matching multi-line targets, and zero disk write when an intermediate step fails)
- R5: [x] covered by `packages/agent-conf/tests/agents-validation.test.ts` → `enforces native and always-on default leader contracts across all 9 platforms and root AGENTS.md (R5, R6, R7, R11)`, `enforces OpenCode V2 schema (rejecting V1 keys, validating mode and V2 permissions object lists) (R12)`, `enforces DeepSeek Harness bundle manifest linkage, hyphenated preset IDs, required plugins, skill plugin rejection, and role tool restrictions (R13, R15)`, `enforces role tool and metadata contracts across Antigravity, Claude Code, Codex, Gemini CLI, Junie, Cursor, and GitHub Copilot (R14)`, `rejects forbidden skill references across all 9 platforms and residual non-English prose with file and line numbers (R15)`, `detects H1, ordered H2, and output contract parity mismatches across all 9 platforms (R8)`; `packages/agent-conf/tests/project-adapter.test.ts` → `rejects residual Spanish in canonical SDD files and active entry files while ignoring managed blocks (R15)`; `packages/agent-conf/tests/package-templates.test.ts` → `rejects dot-prefixed dirs across all 9 platforms, skills dirs, stack coupling in new platform templates, missing placeholders, and non-English prose in template mode (R4, R15, R16)`
- R6: [x] covered by `packages/agent-conf/tests/agents-validation.test.ts` → `produces identical validateHarness pass and role-tool failure results on explicit CRLF and LF disk fixtures for OpenCode V2, DSH, Junie, and GitHub Copilot (R2, R6, R8)` (`agents-validation.test.ts:960-1102`, verifying unmodified CRLF and LF fixtures pass `validateHarness` and multi-line mutations on both CRLF and LF fixtures yield identical `AGENT_ROLE_TOOL_VIOLATION` results)
- R7: [x] covered by `packages/agent-conf/tests/package-templates.test.ts` → `exposes internal @repo/agent-conf package with zero runtime dependencies and CLI bin (R9)` and `passes template validation cleanly across all 9 platforms and 63 English stack-agnostic template files (R1, R4, R8, R16)`, plus `git diff --name-only` confirming zero changes to `packages/agent-conf/src/`, static templates, `packages/agent-conf/package.json`, `packages/cli/`, or `apps/`
- R8: [x] covered by `packages/agent-conf/tests/package-templates.test.ts` → `exposes internal @repo/agent-conf package with zero runtime dependencies and CLI bin (R9)` (`pkgJson.private === true`, `pkgJson.dependencies === undefined`), read-only snapshot checks in `packages/agent-conf/tests/agents-validation.test.ts:1013-1016,1067-1070` and `packages/agent-conf/tests/cli.test.ts:115-116,148-149,198-199`, and full uncached workspace verification

## Completed Tasks

- T1: [x]
- T2: [x]
- T3: [x]
- T4: [x]
- T5: [x]

## Verification Run

- `pnpm exec prettier --check "packages/agent-conf/tests/**/*.ts"`: PASS (`All matched files use Prettier code style!`)
- `pnpm lint`: PASS (`5 successful, 5 total`; uncached `turbo run lint check-types build test --force`: `16 successful, 16 total, 0 cached`, `eslint --max-warnings 0` with 0 warnings)
- `pnpm check-types`: PASS (`5 successful, 5 total`; uncached `tsc --noEmit` / `next typegen` with 0 errors)
- `pnpm build`: PASS (`4 successful, 4 total`; uncached `tsc -p tsconfig.build.json`, Next.js builds, and `olcina-ia` build)
- `pnpm test`: PASS (`6 successful, 6 total`; uncached `@repo/agent-conf` `42/42` across `11` suites and `olcina-ia` `41/41` across `10` suites, `0` failed, `0` skipped)
- `pnpm --filter @repo/agent-conf test`: PASS (`42/42` tests across `11` suites, `0` failures, `0` skipped)
- `node packages/agent-conf/dist/cli.js --mode project --root . --canonical-root packages/agent-conf`: PASS (`SDD Harness Validation: PASS`, `Platforms: agents, claude, codex, gemini, opencode, dsh, junie, cursor, github`, `Checked files: 78 | Errors: 0 | Warnings: 0`)

## Checkpoints

- C1: [x]
- C2: [x]
- C3: [x]
- C4: [x]
- C5: [x] (pending closeout after human sign-off; note that `cli.test.ts`, `dogfooding-repo.test.ts`, `parsers.test.ts`, and `specs-validation.test.ts` show `M` in `git status --short` solely from Prettier's LF working-tree rewrite under Windows `core.autocrlf=true` with zero lines in `git diff`)
- C6: [x]
