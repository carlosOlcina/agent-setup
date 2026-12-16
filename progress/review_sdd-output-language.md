# Review — feature sdd-output-language

**Verdict:** APPROVED

## Requirements ↔ Tests Traceability

- R1: [x] `packages/cli/tests/interactive-flow.test.ts` → interactive init asserts the two language choices.
- R2: [x] `packages/cli/tests/output-language.test.ts` → persists English by default and honors the saved prompt default.
- R3: [x] `packages/cli/tests/output-language.test.ts` → persists English and Spanish. The standalone package test checks the Spanish setting on disk after running the packed API.
- R4: [x] `packages/cli/tests/output-language.test.ts` → adds Codex to an existing Spanish project and rejects a conflicting requested value.
- R5: [x] `packages/cli/tests/output-language.test.ts` checks the instructions of every role on all nine platforms and verifies that the former Gemini and Copilot entry instructions are upgraded when their platforms are already installed and the user selects another platform.
- R6: [x] `packages/agent-conf/tests/output-language.test.ts` → validates the five Spanish EARS forms, rejects malformed clauses and IDs, and checks task references. The packed package test accepts a Spanish feature.
- R7: [x] `packages/agent-conf/tests/output-language.test.ts` → validates an English spec without metadata under both project defaults.
- R8: [x] `packages/agent-conf/tests/output-language.test.ts` → checks invalid project and feature values and file paths. `packages/cli/tests/output-language.test.ts` covers installer failures before writes.
- R9: [x] `packages/cli/tests/output-language.test.ts` → snapshots an existing project around a language-changing preview. `packages/cli/tests/interactive-flow.test.ts` checks cancellation at the language prompt.
- R10: [x] `packages/cli/tests/output-language.test.ts` → checks preservation of a managed block, local specs, history, client settings, and custom Gemini and Copilot entry text during merge, with pre-write skip conflicts and CRLF coverage.

## Completed Tasks

- T1: [x]
- T2: [x]
- T3: [x]
- T4: [x]
- T5: [x]

## Verification Run

- `pnpm.cmd lint` and `pnpm.cmd check-types` passed all five tasks each in the leader's workspace run.
- `pnpm.cmd test` passed all six tasks in that run, including 91 tests with zero failures.
- `pnpm.cmd build` passed all four tasks in that run.
- `node packages/agent-conf/dist/cli.js --root . --canonical-root packages/agent-conf` passed for all nine platforms.
- `node --test packages/cli/tests/output-language.test.ts` passed all five tests in the reviewer run after the migration fix.

## Checkpoints

- C1: [x]
- C2: [x]
- C3: [x]
- C4: [x]
- C5: [x] Pending closeout after human sign-off.
- C6: [x]

## Resolved Finding

1. Spanish activation previously retained English EARS instructions in legacy `GEMINI.md` and `.github/copilot-instructions.md`. The migration now replaces the former canonical sentences in both entry files and includes both files in the pre-write skip check. The regression exercises both entry files while adding another platform and verifies that custom additions survive merge.
