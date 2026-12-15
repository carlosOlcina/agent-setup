# Design — `rename-cli-package`

## Overview

Rename the publishable npm package in `packages/cli` from the provisional unscoped name `olcina-ia` to the scoped package name `@carlos-olcina/ia` (matching the verified npm owner scope `carlos-olcina`), while keeping both executable binary commands (`olcina-ia` and `olcina`) unchanged.

A single consistent naming rule governs every surface:

- **Package identity / headers / version / build logs** (`package.json#name`, `PACKAGE_NAME`, `--version`, `formatBanner`, `formatOperationTextOutput`, `scripts/build.mjs`, outro subject) use `@carlos-olcina/ia`.
- **Runnable shell commands** (`package.json#bin`, `CLI_BIN_NAMES`, `HELP_TEXT` Usage lines, `runInteractiveFlow` validate hints) use `olcina-ia` / `olcina`, or `npx @carlos-olcina/ia` when demonstrating scoped `npx` invocation.

No new runtime dependencies, interfaces, error classes, or source files are introduced.

## Affected Files

### Modify

| File | Planned Change |
| --- | --- |
| `packages/cli/package.json` | Change `"name"` to `"@carlos-olcina/ia"`. Update `"description"` to `"Interactive multi-platform Spec Driven Development (SDD) harness CLI and library (binaries: olcina-ia, olcina)."`. Keep `"version": "0.1.0"`, `"private": false`, `"type": "module"`, `"license": "MIT"`, `"publishConfig": { "access": "public" }`, `"engines"`, `"keywords"`, `"files"`, `"exports"`, `"bin": { "olcina-ia": "./dist/cli.js", "olcina": "./dist/cli.js" }`, `"scripts"`, `"dependencies": { "@clack/prompts": "^1.9.0", "picocolors": "^1.1.1" }`, and `"devDependencies"`. |
| `packages/cli/tsconfig.json` | Replace `"paths": { "olcina-ia": ["./src/index.ts"] }` with `"paths": { "@carlos-olcina/ia": ["./src/index.ts"] }`. |
| `packages/cli/src/const/package-name.const.ts` | Set `PACKAGE_NAME = "@carlos-olcina/ia"` and update JSDoc comment to remove provisional wording (`/** Public scoped npm package name published by packages/cli. */`). |
| `packages/cli/src/const/cli-bin-names.const.ts` | Keep `export const CLI_BIN_NAMES = ["olcina-ia", "olcina"] as const;` unchanged and update JSDoc comment (`/** Binary command names exposed by this package. */`). |
| `packages/cli/src/const/help-text.const.ts` | Import `CLI_BIN_NAMES` directly from sibling `./cli-bin-names.const.js` alongside `./agent-platforms.const.js` and `./package-name.const.js` (never from `./index.js`, preserving acyclic const-leaf rules). Build `Usage:` using `PRIMARY_BIN`, `ALIAS_BIN`, and `npx ${PACKAGE_NAME}`, and replace the provisional `Notice:` line with `Package: ${PACKAGE_NAME} (binaries: ${CLI_BIN_NAMES.join(", ")})`. |
| `packages/cli/src/cli.ts` | Change `--version` stdout line from `` `${PACKAGE_NAME} v${PACKAGE_VERSION} (provisional)\n` `` to `` `${PACKAGE_NAME} v${PACKAGE_VERSION}\n` ``. |
| `packages/cli/src/ui/banner.ts` | Change banner version label from `` c.dim(`v${PACKAGE_VERSION} (provisional)`) `` to `` c.dim(`v${PACKAGE_VERSION}`) ``. |
| `packages/cli/src/ui/prompts.ts` | Import `CLI_BIN_NAMES` alongside `PACKAGE_NAME` from `../const/index.js`. Keep `${PACKAGE_NAME}` as the package subject in the validation-error outro and use `const primaryBin = CLI_BIN_NAMES[0];` for runnable `` `${primaryBin} validate` `` command hints in both outros. |
| `packages/cli/scripts/build.mjs` | Update line 194 stdout summary from `Built olcina-ia:` to `Built @carlos-olcina/ia:`. |
| `packages/cli/README.md` | Retitle to `# \`@carlos-olcina/ia\``, remove the provisional-name blockquote, document exposed binaries (`olcina-ia` and `olcina`), update install examples (`npx @carlos-olcina/ia init`, `npm install -g @carlos-olcina/ia`), add `npx @carlos-olcina/ia` to Usage, update merge intro sentence to `@carlos-olcina/ia`, update Programmatic API import to `from "@carlos-olcina/ia"`, and state explicitly that canonical templates and validator modules are bundled from the strictly private, zero-runtime-dependency, read-only `@repo/agent-conf` package. |
| `docs/architecture.md` | Update `packages/cli/` references (tree comment, architecture principle #2, dependency boundary #3) from provisional `olcina-ia` to `@carlos-olcina/ia` (noting binaries `olcina-ia` and `olcina`), preserving the `@repo/agent-conf` private/zero-runtime-dependency/read-only boundary. |
| `packages/cli/tests/helpers.ts` | Update type import from `"olcina-ia"` to `"@carlos-olcina/ia"`. |
| `packages/cli/tests/client-merge.test.ts` | Update import from `"olcina-ia"` to `"@carlos-olcina/ia"`. |
| `packages/cli/tests/platform-strategies.test.ts` | Update import from `"olcina-ia"` to `"@carlos-olcina/ia"`. |
| `packages/cli/tests/installer-managed-blocks.test.ts` | Update import from `"olcina-ia"` to `"@carlos-olcina/ia"`. |
| `packages/cli/tests/detect-placeholders.test.ts` | Update import from `"olcina-ia"` to `"@carlos-olcina/ia"`. |
| `packages/cli/tests/modularity.test.ts` | Update namespace import from `"olcina-ia"` to `"@carlos-olcina/ia"` and update the missing-export assertion message on line 502 to reference `@carlos-olcina/ia`. Keep all modularity assertions (`EXPECTED_CONST_FILES`, `EXPECTED_DECOMPOSED_FILES`, line/function ceilings, isolation, acyclic imports, `bin` checks) unchanged. |
| `packages/cli/tests/programmatic-api.test.ts` | Update import from `"olcina-ia"` to `"@carlos-olcina/ia"` and assert `PACKAGE_NAME === "@carlos-olcina/ia"` while keeping `CLI_BIN_NAMES` asserted as `["olcina-ia", "olcina"]`. |
| `packages/cli/tests/cli-commands.test.ts` | Update import from `"olcina-ia"` to `"@carlos-olcina/ia"`. Update `--help` assertions (`olcina-ia`, `olcina`, `npx @carlos-olcina/ia`, `@carlos-olcina/ia`, no bare `@carlos-olcina/ia [init|add|validate]`, no `provisional`). Update `--version` assertions to `${PACKAGE_NAME} v${PACKAGE_VERSION}` without `(provisional)`. Update line 110 assertion to `/@carlos-olcina\/ia init complete/`. |
| `packages/cli/tests/interactive-flow.test.ts` | Update import from `"olcina-ia"` to `"@carlos-olcina/ia"`. Assert banner intro matches `/@carlos-olcina\/ia/` and omits `/provisional/i`. Assert completion outro contains `` `olcina-ia validate` `` and omits `` `@carlos-olcina/ia validate` ``. |
| `packages/cli/tests/package-contract.test.ts` | Update import from `"olcina-ia"` to `"@carlos-olcina/ia"`. Assert manifest `name === "@carlos-olcina/ia"`, `PACKAGE_NAME === "@carlos-olcina/ia"`, `version === "0.1.0"`, `description` omits `provisional` and references `olcina-ia`/`olcina`, `tsconfig.json` maps `"@carlos-olcina/ia"` to `["./src/index.ts"]` without `"olcina-ia"`, `scripts/build.mjs` contains `"Built @carlos-olcina/ia:"`, `README.md` omits `provisional` and documents scoped `npx`/`npm install -g`/`import`/`@repo/agent-conf`, `docs/architecture.md` documents `@carlos-olcina/ia` without `provisional`, and active files under `packages/cli/` and `docs/architecture.md` contain no stale package-name references (using regex patterns that do not self-match the test source). |
| `packages/cli/tests/pack-standalone.test.ts` | Update type import from `"olcina-ia"` to `"@carlos-olcina/ia"`, update test title, assert `npm pack` produces exact tarball `"carlos-olcina-ia-0.1.0.tgz"`, unpack into `path.join(isolatedNodeModules, "@carlos-olcina", "ia")` (Windows/POSIX safe), verify `packedPkg.name === "@carlos-olcina/ia"`, `packedPkg.version === "0.1.0"`, `packedPkg.publishConfig?.access === "public"`, execute both `olcina-ia` and `olcina` binaries, and execute standalone ESM `import { initHarness, validateProjectHarness } from "@carlos-olcina/ia";` outside the monorepo. |

### Verified Without Modification

- `packages/cli/src/ui/report.ts` — already interpolates `${PACKAGE_NAME}` in `formatOperationTextOutput` status headers, so output updates automatically to `@carlos-olcina/ia <command> complete` and `@carlos-olcina/ia <command> (dry-run)`.
- `packages/cli/tsconfig.build.json` — contains no `paths` alias.
- `packages/cli/LICENSE` — references the `Olcina-IA` project contributors rather than the npm package name.
- `pnpm-lock.yaml` — keys the workspace importer by relative path (`packages/cli`), and no other workspace package depends on `packages/cli`.
- Internal test temp-dir prefixes (`"olcina-cli-cmds-"`, `"olcina-npm-pack-"`, etc.) and local variable identifier `olcinaApi` in `modularity.test.ts` — internal identifiers, not npm package name references.

### Out of Scope / Explicitly Untouched

- Closed specifications (`specs/interactive-cli/`, `specs/client-config-merge/`) and historical progress logs (`progress/history.md`, `progress/impl_*.md`, `progress/review_*.md`, `progress/pr_*.md`).
- `packages/agent-conf/` (`@repo/agent-conf`) — remains strictly private, zero-runtime-dependency, and read-only.
- **Pre-existing baseline CRLF failures on `main`:** `@repo/agent-conf:test` currently reports `36/39` passing (3 CRLF line-ending assertion failures in `packages/agent-conf/tests/agents-validation.test.ts`), and an unmerged branch `origin/feat/fix-agent-conf-crlf-tests` exists separately. Per one-feature-at-a-time isolation (`AGENTS.md` §3), this feature MUST NOT modify `@repo/agent-conf` tests or merge that fix into `feat/rename-cli-package`.
- **npm publication:** Running `npm publish` is NOT part of the implementation tasks and MUST wait until verification passes, `reviewer` approves, human sign-off is granted, and release state is confirmed.

## Scoped Package Resolution Details

1. **Node.js self-reference resolution:** `packages/cli/tests/*.test.ts` imports from `"@carlos-olcina/ia"` rely on Node.js package self-reference resolution matching `packages/cli/package.json#name` + `exports["."]`, while `tsc --noEmit` relies on `packages/cli/tsconfig.json#compilerOptions.paths`. Both MUST be updated together alongside `dist/` rebuild.
2. **Scoped tarball filename and extraction:** For `"@carlos-olcina/ia"` at `"0.1.0"`, `npm pack` strips `@` and replaces `/` with `-`, producing `carlos-olcina-ia-0.1.0.tgz`. Extracting into `path.join(isolatedNodeModules, "@carlos-olcina", "ia")` with `fs.mkdirSync(..., { recursive: true })` handles both Windows (`\`) and POSIX (`/`) path separators cleanly before `tar -xzf ... --strip-components=1 -C <dir>` runs.
3. **Tuple typing under `noUncheckedIndexedAccess: true`:** Because `CLI_BIN_NAMES` is `["olcina-ia", "olcina"] as const`, destructuring `const [PRIMARY_BIN, ALIAS_BIN] = CLI_BIN_NAMES;` in `help-text.const.ts` and indexing `CLI_BIN_NAMES[0]` in `prompts.ts` both narrow to literal string types without non-null assertions.
4. **Preventing parallel `dist/` race:** `package-contract.test.ts` verifies `scripts/build.mjs` statically (asserting `"Built @carlos-olcina/ia:"`) rather than invoking `build.mjs` inside `node --test`, while live stdout is verified by running `pnpm --filter @carlos-olcina/ia build`.

## Public Signatures, Contracts & Types

- `export const PACKAGE_NAME: "@carlos-olcina/ia"` (previously `"olcina-ia"`).
- `export const CLI_BIN_NAMES: readonly ["olcina-ia", "olcina"]` (unchanged).
- `export const HELP_TEXT: string` (updated text: binary usage lines + `npx @carlos-olcina/ia`, `Package:` line replacing provisional notice).
- All functions, classes, and exported TypeScript interfaces in `packages/cli/src/index.ts` keep identical signatures and types.

## Error & Exception Handling

No new error classes are introduced and existing error exit codes remain unchanged:

- `CliUsageError` (`exitCode = 2`), `CliCancelledError` (`exitCode = 1`), `ConfigConflictError` (`exitCode = 1`), `HarnessValidationError`, and `TemplateResolutionError` behave identically.
- If `packages/cli/package.json#name` and `packages/cli/tsconfig.json#paths` diverge from test imports, `tsc --noEmit` or `node --test` fails explicitly during verification rather than resolving silently to a stale name.
- `pack-standalone.test.ts` fails explicitly if `npm pack` emits an unexpected tarball filename, if the packed `package.json` metadata mismatches `@carlos-olcina/ia`, or if `@repo/*` appears in standalone `node_modules`.

## Discarded Alternatives

1. **Rename CLI binaries to `@carlos-olcina/ia` or remove `olcina-ia` / `olcina` aliases.**
   *Rejected:* Scoped npm package names are not valid direct shell command invocations (users would be forced to run `npx @carlos-olcina/ia` every time), and retaining `olcina-ia` and `olcina` preserves the established CLI UX specified in `feature_list.json`.
2. **Keep `${PACKAGE_NAME}` in `HELP_TEXT` `Usage:` lines and `ui/prompts.ts` command hints.**
   *Rejected:* Substituting `@carlos-olcina/ia` into command positions would emit broken instructions (`@carlos-olcina/ia [init|add|validate]`, `@carlos-olcina/ia validate`). Separating `PACKAGE_NAME` (package identity) from `CLI_BIN_NAMES` (runnable commands) plus explicit `npx ${PACKAGE_NAME}` keeps every printed command accurate.
3. **Read `package.json#name` dynamically in `scripts/build.mjs` or `package-name.const.ts`.**
   *Rejected:* Adds runtime filesystem I/O and fallback logic for a static package identifier that changes rarely, whereas `PACKAGE_NAME` as a leaf constant is simpler (KISS) and strictly verified against `package.json#name` by `package-contract.test.ts`.
4. **Bundle `@repo/agent-conf` CRLF test fixes into `rename-cli-package`.**
   *Rejected:* Violates the one-feature-at-a-time rule in `AGENTS.md` §3. The unmerged branch `origin/feat/fix-agent-conf-crlf-tests` already isolates that concern separately.
