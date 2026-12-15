# Requirements — `fix-agent-conf-crlf-tests`

> Specification of requirements in **strict English EARS notation** (see `docs/specs.md`).
> Every requirement contains a single normative clause (`SHALL` or `SHALL NOT`), avoids ambiguous modal verbs, and is verifiable through concrete automated tests.

## 1. Fixture Helper Line-Ending Normalization and Checked Mutations

- **R1:** WHEN `readFixtureFile` reads a fixture file in `packages/agent-conf/tests/helpers.ts`, the system SHALL normalize CRLF and CR line endings to LF before returning the fixture string.

- **R2:** The system SHALL preserve caller-provided line endings verbatim in `writeFixtureFile` and `snapshotDirectoryTree` inside `packages/agent-conf/tests/helpers.ts`.

- **R3:** WHEN `replaceFixtureText` or `mutateFixtureFile` executes a replacement against LF or CRLF content in `packages/agent-conf/tests/helpers.ts`, the system SHALL normalize line endings in both the source text and the search pattern before applying the replacement.

- **R4:** IF a search pattern passed to `replaceFixtureText` or `mutateFixtureFile` is empty, is absent from the fixture text, or leaves the output identical when search and replacement differ, THEN the system SHALL throw an explicit `Error`.

## 2. Test Suite Updates and Cross-Platform Line-Ending Regression Coverage

- **R5:** WHEN `packages/agent-conf/tests/agents-validation.test.ts`, `packages/agent-conf/tests/project-adapter.test.ts`, and `packages/agent-conf/tests/package-templates.test.ts` mutate or concatenate fixture content, the system SHALL apply the line-ending-safe fixture helpers so every OpenCode V2, DeepSeek Harness, Junie, GitHub Copilot, adapter, and template validation test passes identically on LF and CRLF checkouts.

- **R6:** WHEN automated regression tests in `packages/agent-conf/tests/agents-validation.test.ts` evaluate explicit CRLF and LF disk fixtures, the system SHALL verify that unmodified CRLF and LF fixtures pass `validateHarness` and that multi-line fixture mutations on both CRLF and LF fixtures trigger the expected role-tool validation errors.

## 3. Scope Boundaries and Package Constraints

- **R7:** The system SHALL NOT alter production source modules under `packages/agent-conf/src/`, static harness templates under `packages/agent-conf/`, or runtime dependencies in `packages/agent-conf/package.json`.

- **R8:** The system SHALL maintain private package visibility, zero runtime dependencies, and read-only validator behavior in `@repo/agent-conf` while passing workspace lint, typecheck, build, and test verification.
