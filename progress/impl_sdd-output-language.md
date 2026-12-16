# SDD Output Language Implementation

The CLI adds an output language selection with English as the default. It writes the selection through the existing installation plan and preserves it when adding a platform. Spanish activation upgrades existing SDD instructions through merge and reports conflicts before writing when explicit skip would leave legacy instructions in use.

The read-only validator uses the language recorded on each feature. Spanish EARS uses the same requirement numbering, task references, and spec structure as English. Missing legacy feature metadata continues to select English.

## Changed Areas

- CLI installer, planning and merge logic, prompt flow, and public option types in `packages/cli/src/`.
- Project language parsing and EARS validation in `packages/agent-conf/src/`.
- Agent instructions on all nine platforms and the corresponding canonical and project documentation. The root Turborepo managed block is preserved.
- CLI, validator, interactive installation, and packed distribution tests.

## Requirement Traceability

| Requirement | Automated test |
|---|---|
| R1 | `packages/cli/tests/interactive-flow.test.ts` checks both options in the interactive init prompt. |
| R2 | `packages/cli/tests/output-language.test.ts` verifies the English default and verifies the saved value becomes the initial prompt selection. |
| R3 | `packages/cli/tests/output-language.test.ts` persists the selected language across installations and `packages/cli/tests/pack-standalone.test.ts` checks it in a standalone install. |
| R4 | `packages/cli/tests/output-language.test.ts` adds a platform to a project with Spanish configured and rejects an explicit conflicting selection. |
| R5 | `packages/cli/tests/output-language.test.ts` inspects every installed role on all nine platforms, including the embedded DeepSeek Harness prompts. It also checks migration of former Gemini and Copilot entry instructions when only another platform is selected. |
| R6 | `packages/agent-conf/tests/output-language.test.ts` accepts all five Spanish EARS forms and checks duplicates, repeated clauses, weak verbs, and invalid task references. The packed package test validates Spanish output end to end. |
| R7 | `packages/agent-conf/tests/output-language.test.ts` validates a legacy English spec alongside Spanish specs under either project default. |
| R8 | The CLI and validator language suites check invalid values and non-regular configuration paths. The validator test checks project and feature paths. |
| R9 | The CLI language suite checks a full directory snapshot after dry run. The interactive cancellation suite checks cancellation at the language prompt with no writes. |
| R10 | The CLI language suite upgrades a legacy install while preserving a managed block, a local spec and history, client settings, and custom Gemini and Copilot entry instructions. It also checks CRLF guides and verifies no mutations on skip conflict. |

## Review Correction

The migration now recognizes the prior canonical English EARS instruction in `GEMINI.md` and `.github/copilot-instructions.md`. A merge replaces the previous spec-author line in each document without replacing the document. An explicit skip reports both conflicting paths before applying any write, even when the installer selection excludes those existing platforms.

## Verification

- `pnpm.cmd lint` passed all five tasks with zero warnings.
- `pnpm.cmd check-types` passed all five tasks.
- `pnpm.cmd test` passed all six tasks, with 44 validator tests and 47 CLI tests and zero failures after the review correction.
- `pnpm.cmd build` passed all four tasks.
- The standalone package test passed after packing and installing into an isolated location. It verifies the saved Spanish choice and a project with both English and Spanish specs.
- Canonical project validation passed across all nine platforms with zero errors and warnings.
- After the entry migration correction, the focused CLI language and modularity run passed all 12 tests, and canonical project validation and `git diff --check` passed again.
