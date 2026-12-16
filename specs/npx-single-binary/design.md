# Design — `npx-single-binary`

## Overview

Built on top of `feat/rename-cli-package` (`@carlos-olcina/ia` at `064b92e`), this change removes the secondary `olcina` binary alias from `packages/cli` so `@carlos-olcina/ia` exposes exclusively `{ "olcina-ia": "./dist/cli.js" }`, and standardizes all user-facing CLI guidance (`HELP_TEXT`, interactive outro hints, `packages/cli/README.md`, and `docs/architecture.md`) on `npx @carlos-olcina/ia` as the sole documented invocation.

No new runtime dependencies, source modules, interfaces, constants, or error classes are introduced. Existing module layout, error handling, and `@repo/agent-conf` boundaries remain unchanged.

## Affected Files

### Modify

| File | Planned Change |
| --- | --- |
| `packages/cli/package.json` | Set `"bin"` exclusively to `{ "olcina-ia": "./dist/cli.js" }` (removing `"olcina"`). Update `"description"` to `"Interactive multi-platform Spec Driven Development (SDD) harness CLI and library (binary: olcina-ia)."`. Preserve `"name": "@carlos-olcina/ia"`, `"version": "0.1.0"`, `"private": false`, `"type": "module"`, `"license": "MIT"`, `"publishConfig": { "access": "public" }`, `"engines"`, `"keywords"`, `"files"`, `"exports"`, `"scripts"`, `"dependencies": { "@clack/prompts": "^1.9.0", "picocolors": "^1.1.1" }`, and `"devDependencies"`. |
| `packages/cli/src/const/cli-bin-names.const.ts` | Narrow `CLI_BIN_NAMES` from `["olcina-ia", "olcina"] as const` to `["olcina-ia"] as const`, and update JSDoc comment to singular (`/** Binary command name exposed by this package. */`). |
| `packages/cli/src/const/help-text.const.ts` | Keep direct sibling imports from `./agent-platforms.const.js`, `./cli-bin-names.const.js`, and `./package-name.const.js` (never from `./index.js`, preserving acyclic const-leaf imports). Destructure `const [PRIMARY_BIN] = CLI_BIN_NAMES;`. Set `Usage:` to the single line `npx ${PACKAGE_NAME} [init|add|validate] [target-dir] [options]`, and set the package header line to `Package: ${PACKAGE_NAME} (binary: ${PRIMARY_BIN})`. Keep `Subcommands:` and `Options:` intact. |
| `packages/cli/src/ui/prompts.ts` | Remove unused `CLI_BIN_NAMES` import and `primaryBin` variable. Update both outro hints (validation-error outro around line 132 and success completion outro around line 150) to reference `` `npx ${PACKAGE_NAME} validate` `` instead of `` `${primaryBin} validate` ``. |
| `packages/cli/README.md` | Update subtitle to describe the single `olcina-ia` binary invoked via `npx @carlos-olcina/ia`. Replace the `## Installation` snippet with `npx @carlos-olcina/ia init` only (removing global install commands, `olcina-ia init`, and `olcina init`, and avoiding the literal phrase `npm install -g` or `npm i -g` in prose). Replace the `## CLI Usage` block with the single line `npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]`. Keep all other sections and the `@repo/agent-conf` strictly private, zero-runtime-dependency, read-only boundary statement intact. |
| `docs/architecture.md` | Update the `packages/cli/` tree comment (line 18) and Architectural Principle #2 (line 32) to state that `@carlos-olcina/ia` exposes the single `olcina-ia` binary for `npx @carlos-olcina/ia` usage, removing the `olcina` alias while preserving all `@repo/agent-conf` boundary statements (`private: true`, zero-runtime-dependency, read-only). |
| `packages/cli/tests/package-contract.test.ts` | Assert `cliPkg.bin` deep-equals `{ "olcina-ia": "./dist/cli.js" }`, `cliPkg.description` identifies `binary: olcina-ia` without plural `binaries` or the removed alias, `README.md` documents `npx @carlos-olcina/ia` as the sole CLI invocation without global install commands or bare `olcina-ia`/`olcina` usage lines, and `docs/architecture.md` documents `npx @carlos-olcina/ia` and the single `olcina-ia` binary without the removed alias. Extend the stale-reference audit using dynamically constructed patterns (preventing self-matching) to reject standalone `olcina` alias tokens and `npm install -g` / `npm i -g` across active non-test files, and to reject `"olcina":` / `bin?.olcina` / standalone `olcina init|add|validate` invocations across `packages/cli/tests/**`. |
| `packages/cli/tests/modularity.test.ts` | Replace the two separate `bin` assertions (`bin?.["olcina-ia"]` and `bin?.olcina`) with `assert.deepEqual(cliPkg.bin, { "olcina-ia": "./dist/cli.js" });`. Keep all SOLID modularity assertions, `EXPECTED_CONST_FILES`, `EXPECTED_CONST_EXPORTS`, `EXPECTED_DECOMPOSED_FILES`, line/function bounds, isolation rules, and circular-import checks unchanged. |
| `packages/cli/tests/programmatic-api.test.ts` | Update `CLI_BIN_NAMES` assertion from `["olcina-ia", "olcina"]` to `["olcina-ia"]`. |
| `packages/cli/tests/cli-commands.test.ts` | Update `--help` assertions to require `Usage:` containing exclusively `npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]`, require `Package: @carlos-olcina/ia (binary: olcina-ia)`, reject bare `olcina-ia [init|add|validate]` and bare `@carlos-olcina/ia [init|add|validate]` usage lines, reject standalone `olcina` alias tokens, and reject `npm install -g` / `npm i -g`. Preserve exact `-h` parity, `--version` / `-v` / `dist/cli.js --version`, `--merge`, and all command/error exit-code tests. |
| `packages/cli/tests/interactive-flow.test.ts` | Update completion outro and validation-error outro assertions to require `` `npx @carlos-olcina/ia validate` `` and reject `` `olcina-ia validate` `` as well as standalone `olcina` alias tokens. Rename the validation-error outro test title to match the new hint text. |
| `packages/cli/tests/pack-standalone.test.ts` | Assert `packedPkg.bin` deep-equals `{ "olcina-ia": "./dist/cli.js" }` and explicitly verify no `"olcina"` key exists in `packedPkg.bin` (using a non-literal/computed check). Execute `init`, `add`, and `validate` outside the monorepo through the single `olcina-ia` binary (`packedPkg.bin["olcina-ia"]`). Verify offline `npx` single-binary resolution by package name (`@carlos-olcina/ia`) against `targetRepoCli` with zero network access (via `npm-cli.js` / `npx` in offline mode using the isolated unpacked package or packed tarball `carlos-olcina-ia-0.1.0.tgz`), asserting exit code `0`, valid JSON `ValidationResult`, and that no `olcina` shim is created in `node_modules/.bin/`. |

### Verified Without Modification

- `packages/cli/src/ui/banner.ts` — reads only `PACKAGE_NAME` and `PACKAGE_VERSION`; contains zero references to `CLI_BIN_NAMES` or the removed `olcina` alias.
- `packages/cli/src/ui/report.ts` — reads only `PACKAGE_NAME` and `PLATFORM_METADATA`; contains zero references to `CLI_BIN_NAMES` or the removed `olcina` alias.
- `packages/cli/src/cli.ts` — reads `HELP_TEXT`, `PACKAGE_NAME`, and `PACKAGE_VERSION`; inherits updated `HELP_TEXT` automatically with zero references to `CLI_BIN_NAMES` or the removed `olcina` alias.
- `packages/cli/src/const/index.ts` and `packages/cli/src/index.ts` — already re-export `CLI_BIN_NAMES` without assuming tuple length.
- `packages/cli/scripts/build.mjs` — logs `Built @carlos-olcina/ia:` and validates bundled templates; contains zero references to `olcina` alias.
- `packages/cli/src/cli/args.ts`, `packages/cli/src/cli/commands.ts`, `packages/cli/src/core/**`, `packages/cli/src/errors/**`, `packages/cli/src/interfaces/**`, `packages/cli/src/validator/**` — contain zero references to `CLI_BIN_NAMES` or the removed `olcina` alias.
- `packages/agent-conf/**` — strictly private (`private: true`), zero-runtime-dependency, read-only, and untouched.

### Out of Scope / Explicitly Untouched

- Closed specifications (`specs/interactive-cli/`, `specs/client-config-merge/`, `specs/rename-cli-package/`, `specs/fix-agent-conf-crlf-tests/`, etc.) and historical progress records (`progress/history.md`, `progress/impl_*.md`, `progress/review_*.md`, `progress/pr_*.md`).
- Internal test temp-dir prefixes (`"olcina-cli-cmds-"`, `"olcina-npm-pack-"`, `"olcina-tui-..."`, etc.) and local variable identifier `olcinaApi` in `modularity.test.ts` — internal identifiers, not binary alias references.
- Publishing to npm (`npm publish` is out of scope for implementation).

## Public Signatures, Contracts & Types

Only one exported constant narrows its literal tuple type:

```ts
// Before:
export const CLI_BIN_NAMES: readonly ["olcina-ia", "olcina"];

// After:
export const CLI_BIN_NAMES: readonly ["olcina-ia"];
```

Resulting `HELP_TEXT` header:

```text
Usage:
  npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]

Package: @carlos-olcina/ia (binary: olcina-ia)
```

Resulting `runInteractiveFlow` outro messages:

- Completion outro: ``SDD harness ready! Run `npx @carlos-olcina/ia validate` anytime to verify harness health.``
- Validation-error outro: ``@carlos-olcina/ia finished with validation errors. Resolve the issues above and re-run `npx @carlos-olcina/ia validate`.``

All other exported functions, constants, error classes, CLI flags, subcommands, and TypeScript interfaces in `packages/cli/src/index.ts` retain identical signatures and types.

## Standalone Offline `npx` Resolution & Stale-Reference Regex Details

1. **Why standalone `npx @carlos-olcina/ia` resolves to `olcina-ia`:** npm's `npx` / `npm exec` inspects the package manifest's `bin` object; when `bin` has exactly one entry (`{ "olcina-ia": "./dist/cli.js" }`), `npx @carlos-olcina/ia` executes that single binary even though the binary key (`olcina-ia`) differs from the unscoped package name (`ia`).
2. **Offline `npx` test execution (`pack-standalone.test.ts`):** Mirroring `runNpmPack` (resolving `npm-cli.js` beside `process.execPath` for Windows and POSIX compatibility), the test writes a minimal `package.json` in `isolatedDir`, ensures no network access is used (`--offline`, `--no`), and runs `npm-cli.js exec` against the packed/unpacked single-binary package (`--package=<tgzOrInstalled>` / `@carlos-olcina/ia`) executing `validate --root <targetRepoCli> --json` to verify single-bin resolution returns exit code `0` with `valid: true` and zero `olcina` bin shims. If `npm exec --offline` requires a `.bin` link or local tarball reference, the test populates it strictly from the local `carlos-olcina-ia-0.1.0.tgz` artifact without touching the registry.
3. **Word-boundary-safe stale alias regex:** Standard `\bolcina\b` falsely matches `olcina-ia`, `@carlos-olcina/ia`, and `carlos-olcina-ia-0.1.0.tgz` because `-` is a non-word character. The guard in `package-contract.test.ts` uses:
   - `const removedAlias = `${"olc"}${"ina"}`;`
   - `removedAliasPattern = new RegExp(`(?<![a-zA-Z0-9-])${removedAlias}(?![a-zA-Z0-9-])`);` (active non-test files)
   - `globalInstallPattern = new RegExp(`\\bnpm\\s+(?:install|i)\\s+-g\\b`, "i");` (active non-test files)
   - `removedAliasBinKeyPattern = new RegExp(`["']${removedAlias}["']\\s*:|\\bbin\\??\\.${removedAlias}\\b`);` (test files)
   - `removedAliasCommandPattern = new RegExp(`(?<![a-zA-Z0-9-])${removedAlias}\\s+(?:\\[init\\|add\\|validate\\]|init\\b|add\\b|validate\\b)`);` (test files)
   Because `removedAlias` is built dynamically, `package-contract.test.ts` does not self-match.
4. **Prose rule for global install removal:** Neither `packages/cli/README.md` nor `docs/architecture.md` writes the literal global-install command (even negated); use natural phrasing such as `"Run directly with npx @carlos-olcina/ia without global installation."` so `globalInstallPattern` passes without exceptions.
5. **Tuple narrowing under `noUncheckedIndexedAccess: true`:** `const [PRIMARY_BIN] = CLI_BIN_NAMES;` in `help-text.const.ts` narrows cleanly to literal `"olcina-ia"` without non-null assertions.

## Error & Exception Handling

No new error classes are introduced and existing error behavior remains unchanged:

- `CliUsageError` (`exitCode = 2`), `CliCancelledError` (`exitCode = 1`), `ConfigConflictError` (`exitCode = 1`), `HarnessValidationError`, and `TemplateResolutionError` behave identically.
- `runCli` still returns `exitCode = 0` for `--help` / `-h` and `--version` / `-v`, `exitCode = 1` on validation failures / cancellations / `ConfigConflictError`, and `exitCode = 2` on invalid usage.
- `pack-standalone.test.ts` fails explicitly if `packedPkg.bin` contains anything other than `{ "olcina-ia": "./dist/cli.js" }`, if `@repo/*` appears in isolated `node_modules`, or if offline single-bin `npx` resolution exits non-zero or emits invalid JSON.

## Discarded Alternatives

1. **Use `"bin": "./dist/cli.js"` string shorthand (mapping to `"ia"`).**
   *Rejected:* For a scoped package `@carlos-olcina/ia`, npm maps string shorthand `"bin"` to the unscoped package name `"ia"`, risking collisions with generic `"ia"` commands/aliases and removing the explicit, brand-aligned `olcina-ia` binary entry. An explicit single-key object `{ "olcina-ia": "./dist/cli.js" }` lets `npx @carlos-olcina/ia` resolve unambiguously with zero collision risk.
2. **Retain the secondary `"olcina"` binary alias.**
   *Rejected:* Increases binary/documentation surface without benefit for an `npx`-first package and conflicts directly with the feature objective of simplifying `@carlos-olcina/ia` to one binary.
3. **Keep `npm install -g @carlos-olcina/ia` and bare `olcina-ia` command hints in `HELP_TEXT`, `prompts.ts`, or `README.md`.**
   *Rejected:* Mixing global install instructions and bare binary commands with `npx @carlos-olcina/ia` creates inconsistent guidance; standardizing every printed command on `npx @carlos-olcina/ia` keeps CLI output, interactive hints, and documentation coherent.
4. **Delete `CLI_BIN_NAMES` from `packages/cli/src/const/` and public exports.**
   *Rejected:* Breaks the public programmatic API surface in `src/index.ts` and violates the `EXPECTED_CONST_FILES` / `EXPECTED_CONST_EXPORTS` contracts enforced by `modularity.test.ts`. Narrowing `CLI_BIN_NAMES` to `readonly ["olcina-ia"]` preserves API compatibility cleanly.
