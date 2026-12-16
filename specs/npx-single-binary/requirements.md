# Requirements — `npx-single-binary`

> Feature: Simplify `@carlos-olcina/ia` (`packages/cli`) to expose only the single `olcina-ia` binary mapped to `./dist/cli.js` for `npx @carlos-olcina/ia` usage, removing the secondary `olcina` binary alias and global installation instructions.
> Notation: Strict English EARS (`SHALL` / `SHALL NOT`).

## Package Metadata & Binary Contract

- **R1:** The system SHALL set the `"bin"` field in `packages/cli/package.json` exclusively to `{ "olcina-ia": "./dist/cli.js" }` with no `"olcina"` entry.
- **R2:** The system SHALL set the `"description"` field in `packages/cli/package.json` to identify the single `"olcina-ia"` binary without referencing `"olcina"` as a secondary alias or using plural `"binaries"`.
- **R3:** The system SHALL retain `"name"` set to `"@carlos-olcina/ia"`, `"version"` set to `"0.1.0"`, `"private"` set to `false`, `"license"` set to `"MIT"`, `"publishConfig.access"` set to `"public"`, `"files"` set to `["dist", "README.md", "LICENSE"]`, `"exports"."."` mapping to `"./dist/index.d.ts"` and `"./dist/index.js"`, and `"dependencies"` containing exclusively `"@clack/prompts"` and `"picocolors"` in `packages/cli/package.json`.
- **R4:** The system SHALL export `CLI_BIN_NAMES` with the single-element readonly tuple `["olcina-ia"]` from `packages/cli/src/const/cli-bin-names.const.ts` and re-export it through `packages/cli/src/const/index.ts` and `packages/cli/src/index.ts`.

## CLI Help Output & Interactive Outro Hints

- **R5:** WHEN the CLI executes with `--help` or `-h`, the system SHALL print `HELP_TEXT` listing `npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]` as the sole line under `Usage:` without bare `olcina-ia`, `olcina`, or `@carlos-olcina/ia` command lines.
- **R6:** WHEN the CLI executes with `--help` or `-h`, the system SHALL identify `Package: @carlos-olcina/ia (binary: olcina-ia)` in `HELP_TEXT` without referencing the removed `"olcina"` alias or global installation commands.
- **R7:** WHEN `runInteractiveFlow` renders the success completion outro message, the system SHALL instruct users to run `` `npx @carlos-olcina/ia validate` `` without referencing `` `olcina-ia validate` `` or the removed `"olcina"` alias.
- **R8:** WHEN `runInteractiveFlow` renders the validation-error outro message, the system SHALL instruct users to run `` `npx @carlos-olcina/ia validate` `` without referencing `` `olcina-ia validate` `` or the removed `"olcina"` alias.
- **R9:** The system SHALL preserve all existing CLI subcommands, option flags, exit codes, error classes, and programmatic API signatures across `packages/cli/src/` other than narrowing `CLI_BIN_NAMES` to `readonly ["olcina-ia"]`.

## Documentation & Architectural Boundary

- **R10:** The system SHALL document `npx @carlos-olcina/ia` as the sole CLI invocation in `packages/cli/README.md`, omit `npm install -g`, omit `npm i -g`, omit bare `olcina-ia` or `olcina` invocation lines, identify `"olcina-ia"` as the single exposed binary, and state that `"@repo/agent-conf"` remains strictly private, zero-runtime-dependency, and read-only.
- **R11:** The system SHALL document `packages/cli` in `docs/architecture.md` as `"@carlos-olcina/ia"` exposing the single `"olcina-ia"` binary for `npx @carlos-olcina/ia` usage, omit references to the removed `"olcina"` alias, and retain the boundary that `"@repo/agent-conf"` remains strictly private, zero-runtime-dependency, and read-only.
- **R12:** The system SHALL keep `packages/agent-conf/package.json` configured with `"name"` set to `"@repo/agent-conf"`, `"private"` set to `true`, and zero runtime `"dependencies"`, with its CLI remaining strictly read-only.

## Test Suite, Standalone Packaging, Modularity & Stale-Reference Guard

- **R13:** WHEN `packages/cli/tests/pack-standalone.test.ts` runs `npm pack` on `packages/cli`, the system SHALL verify that the packed `"carlos-olcina-ia-0.1.0.tgz"` manifest declares `"bin"` exclusively as `{ "olcina-ia": "./dist/cli.js" }` with no `"olcina"` entry and installs exclusively `"@clack/prompts"` and `"picocolors"` (with zero `"@repo/*"` packages) inside an isolated directory outside the monorepo.
- **R14:** WHEN `packages/cli/tests/pack-standalone.test.ts` runs CLI verification against the unpacked standalone `"@carlos-olcina/ia"` package, the system SHALL execute `init`, `add`, and `validate` through the single `"olcina-ia"` binary and verify offline `npx` single-binary resolution by package name (`@carlos-olcina/ia`) against a target repository outside the monorepo with exit code `0` and valid JSON output.
- **R15:** The system SHALL assert the single `"olcina-ia"` binary, absence of `"olcina"`, and `npx @carlos-olcina/ia` help and outro output across `packages/cli/tests/package-contract.test.ts`, `packages/cli/tests/modularity.test.ts`, `packages/cli/tests/programmatic-api.test.ts`, `packages/cli/tests/cli-commands.test.ts`, `packages/cli/tests/interactive-flow.test.ts`, and `packages/cli/tests/pack-standalone.test.ts`.
- **R16:** The system SHALL satisfy every SOLID modularity invariant enforced by `packages/cli/tests/modularity.test.ts`, including file-line ceilings (`<= 250`), module-function ceilings (`<= 8`), isolated `interfaces/`, `const/`, and `errors/` directories, acyclic const-leaf imports, zero circular imports, and zero `"@repo/agent-conf"` leakage in emitted `dist/**/*.d.ts` files.
- **R17:** The system SHALL NOT retain stale active references to the removed `"olcina"` binary alias or global `npm install -g` / `npm i -g` instructions inside `packages/cli/package.json`, `packages/cli/tsconfig.json`, `packages/cli/scripts/build.mjs`, `packages/cli/README.md`, `docs/architecture.md`, or `packages/cli/src/**`, nor stale `"olcina"` binary mappings or command invocations inside `packages/cli/tests/**`.

## Acceptance Criteria Traceability

| Feature Acceptance Criterion | Mapped Requirements |
| --- | --- |
| Set `packages/cli/package.json` `"bin"` exclusively to `{ "olcina-ia": "./dist/cli.js" }`, update `"description"`, and keep `name`, `version`, `publishConfig.access`, `license`, `files`, `exports`, and exclusive runtime dependencies | R1, R2, R3 |
| Update `CLI_BIN_NAMES` to readonly `["olcina-ia"]`, and update `HELP_TEXT` and `prompts.ts` outro hints to `npx @carlos-olcina/ia` with zero removed `"olcina"` alias references | R4, R5, R6, R7, R8, R9 |
| Update `packages/cli/README.md` and `docs/architecture.md` for `npx @carlos-olcina/ia` sole invocation, remove `npm install -g` and `"olcina"` alias examples, reflect single `"olcina-ia"` binary, and preserve `@repo/agent-conf` boundary | R10, R11, R12 |
| Update all affected `packages/cli` tests (including single-bin packing and `npx` execution behavior) and preserve SOLID modularity invariants | R13, R14, R15, R16 |
| Verify `packages/cli` and workspace lint, check-types, build, and tests pass with zero stale active references to the removed `"olcina"` alias outside closed historical specs/progress records | R16, R17 |
