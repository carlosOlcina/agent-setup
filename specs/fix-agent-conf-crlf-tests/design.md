# Design — `fix-agent-conf-crlf-tests`

## 1. Architectural Overview

On Windows checkouts using Git `core.autocrlf=true`, static text templates inside `packages/agent-conf/` are checked out with `\r\n` (CRLF) line endings while Linux/macOS/CI checkouts use `\n` (LF). Production validators and parsers under `packages/agent-conf/src/` (`normalizeLineEndings` in `src/parsers/markdown.ts`, `frontmatter.ts`, `yaml.ts`, `toml.ts`, `structure.validator.ts`, `agents.validator.ts`, and `specs.validator.ts`) already handle CRLF and LF identically — proven by `dogfooding-repo.test.ts` passing on Windows checkouts.

However, `readFixtureFile` in `packages/agent-conf/tests/helpers.ts` currently returns raw `fs.readFileSync(..., "utf8")` strings containing `\r\n` on Windows, and `packages/agent-conf/tests/agents-validation.test.ts` runs multi-line `.replace("...\n...", "...")` calls directly on those raw strings. When a fixture file contains `\r\n`, `String.prototype.replace` silently returns the unmodified original string, leaving the test fixture valid and causing three deterministic Windows failures:

1. `enforces OpenCode V2 schema (rejecting V1 keys, validating mode and V2 permissions object lists) (R12)` — silent no-op mutations on `.opencode/agents/spec_author.md` and `.opencode/agents/implementer.md`.
2. `enforces DeepSeek Harness bundle manifest linkage, hyphenated preset IDs, required plugins, skill plugin rejection, and role tool restrictions (R13, R15)` — silent no-op mutations on `.dsh/cordis.patch.yml`.
3. `enforces role tool and metadata contracts across Antigravity, Claude Code, Codex, Gemini CLI, Junie, Cursor, and GitHub Copilot (R14)` — silent no-op mutations on `.junie/agents/commiter.md` and `.github/agents/leader.agent.md`.

```mermaid
flowchart LR
    Disk["Disk Fixture File (CRLF on Windows, LF on POSIX)"] -->|"readFixtureFile normalizes CR/CRLF to LF"| Normalized["LF String in Test Helper"]
    Normalized -->|"replaceFixtureText normalizes search and checks match"| Mutated["Verified Modified LF String"]
    Mutated -->|"writeFixtureFile writes verbatim"| UpdatedDisk["Mutated Disk Fixture"]
    Disk -->|"writeFixtureFile preserves explicit CRLF/LF"| Regression["Explicit CRLF and LF Regression Fixtures"]
```

This fix isolates all changes strictly within `packages/agent-conf/tests/`, keeping `packages/agent-conf/src/**`, static templates, `packages/agent-conf/package.json`, and `packages/cli/**` untouched.

---

## 2. Affected Files and Audit of `packages/agent-conf/tests/`

### 2.1 Files Modified

| Path | Action | Responsibility |
| --- | --- | --- |
| `packages/agent-conf/tests/helpers.ts` | Modify | Add `normalizeTestLineEndings`, normalize line endings in `readFixtureFile`, keep `writeFixtureFile` and `snapshotDirectoryTree` verbatim, and export `FixtureReplacement`, `replaceFixtureText`, and `mutateFixtureFile` with non-empty/match/change assertions. |
| `packages/agent-conf/tests/agents-validation.test.ts` | Modify | Replace every raw `.replace(...)` mutation across tests (`default leader`, `OpenCode V2`, `DSH`, `role tools`, `non-English`, and `parity`) with `mutateFixtureFile` / `replaceFixtureText`, and add explicit CRLF and LF regression tests covering helper normalization, error assertions, and `validateHarness` parity. |
| `packages/agent-conf/tests/project-adapter.test.ts` | Modify | Replace the raw `.replace(...)` call on `AGENTS.md` with `mutateFixtureFile` so silent no-ops are impossible. |
| `packages/agent-conf/tests/package-templates.test.ts` | Modify | Use `readFixtureFile` when appending non-English text to `cursor/rules/sdd-leader.mdc` and assert `pkgJson.private === true` alongside `pkgJson.dependencies === undefined`. |

### 2.2 Complete Audit of Unchanged Test Files and Untouched Boundaries

| Path | Audit Findings | Action Needed |
| --- | --- | --- |
| `packages/agent-conf/tests/parsers.test.ts` | Uses inline template literals (ECMAScript normalizes literal source endings to `\n`) and already tests `\r\n` JSON input. No disk fixture reads or `.replace(...)` mutations. | None |
| `packages/agent-conf/tests/cli.test.ts` | Uses `snapshotDirectoryTree`, `runCli`, `spawnSync`, and `writeFixtureFile` with inline strings. No fixture `.replace(...)` mutations. | None |
| `packages/agent-conf/tests/specs-validation.test.ts` | Uses inline template literals and `writeFixtureFile`. No fixture `.replace(...)` mutations. | None |
| `packages/agent-conf/tests/dogfooding-repo.test.ts` | Reads repository files read-only via `fs.readFileSync` and executes `validateHarness` / `runCli`, passing on both CRLF and LF checkouts. | None |
| `packages/agent-conf/src/**`, templates, `package.json` | Already line-ending agnostic; `private: true`, zero runtime dependencies, read-only validator. | Untouched |

---

## 3. Public Signatures and Test Helper Contracts

All helper extensions live inside `packages/agent-conf/tests/helpers.ts` using strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, zero `any`):

```ts
export interface FixtureReplacement {
  readonly search: string;
  readonly replacement: string;
}

export function normalizeTestLineEndings(content: string): string;

export function readFixtureFile(
  rootDir: string,
  relativePath: string,
): string;

export function writeFixtureFile(
  rootDir: string,
  relativePath: string,
  content: string,
): void;

export function replaceFixtureText(
  content: string,
  search: string,
  replacement: string,
): string;

export function mutateFixtureFile(
  rootDir: string,
  relativePath: string,
  replacements: readonly FixtureReplacement[],
): void;
```

Contract semantics:

- `normalizeTestLineEndings(content)` replaces `\r\n` and standalone `\r` with `\n`.
- `readFixtureFile(rootDir, relativePath)` reads UTF-8 text from disk and returns `normalizeTestLineEndings(raw)`.
- `writeFixtureFile(rootDir, relativePath, content)` writes `content` verbatim without normalizing line endings, allowing tests to write explicit `\r\n` or `\n` disk fixtures.
- `snapshotDirectoryTree(rootDir)` continues reading raw UTF-8 strings verbatim so byte/line-ending mutations are never masked.
- `replaceFixtureText(content, search, replacement)` normalizes `content`, `search`, and `replacement` with `normalizeTestLineEndings`, validates `search` matched, performs the replacement, verifies the text actually changed when `normalizedSearch !== normalizedReplacement`, and returns the updated LF string.
- `mutateFixtureFile(rootDir, relativePath, replacements)` requires a non-empty `replacements` list, reads the file via `readFixtureFile`, applies each `{ search, replacement }` sequentially via `replaceFixtureText` (wrapping errors with `relativePath` context if needed), and writes the mutated text back via `writeFixtureFile`.

---

## 4. Error Handling

- **Empty search string:** If `normalizedSearch.length === 0`, `replaceFixtureText` throws `new Error("Fixture replacement search pattern must not be empty.")`.
- **Missing search target:** If `!normalizedContent.includes(normalizedSearch)`, `replaceFixtureText` throws `new Error(\`Fixture replacement target was not found: ${JSON.stringify(normalizedSearch)}\`)`.
- **Silent no-op protection:** If `normalizedSearch !== normalizedReplacement && updated === normalizedContent`, `replaceFixtureText` throws `new Error(\`Fixture replacement produced no change for: ${JSON.stringify(normalizedSearch)}\`)`.
- **Empty replacement list:** If `replacements.length === 0`, `mutateFixtureFile` throws `new Error(\`mutateFixtureFile requires at least one replacement for "${relativePath}".\`)`.
- All errors propagate directly to `node:test` so any broken fixture mutation fails immediately with actionable file and target diagnostics instead of silently passing or misreporting downstream assertions.

---

## 5. Discarded Alternatives

1. **Normalizing line endings inside `copyDirSync` and `writeFixtureFile` (or forcing LF via `.gitattributes`):**
   - _Rejected because:_ Converting every fixture file on disk to LF during `copyDirSync` / `writeFixtureFile` would prevent `validateHarness` from exercising real CRLF template files during Windows test runs and would mask CRLF validator regressions. Relying solely on `.gitattributes` also leaves tests vulnerable whenever CRLF files exist on disk and does not guard against silent no-op `.replace(...)` calls.
2. **Replacing only the four failing `.replace(...)` calls with `\r?\n` regular expressions:**
   - _Rejected because:_ Ad-hoc regex patterns duplicate boilerplate across tests, keep `readFixtureFile` platform-dependent, and leave single-line `.replace(...)` calls unprotected against silent no-op matches when templates evolve. Centralizing LF normalization in `readFixtureFile` plus checked mutations in `replaceFixtureText` / `mutateFixtureFile` adheres to DRY and prevents silent no-ops suite-wide.
3. **Exporting internal `normalizeLineEndings` from `@repo/agent-conf` (`src/index.ts`):**
   - _Rejected because:_ Altering the public package API of `packages/agent-conf/src/` for a test-only helper change expands scope unnecessarily and violates the constraint to keep `packages/agent-conf/src/**` untouched.
