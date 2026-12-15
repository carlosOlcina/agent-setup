# Requirements — `rename-cli-package`

> Feature: Rename the publishable CLI package in `packages/cli` from provisional name `olcina-ia` to scoped npm package `@carlos-olcina/ia` while retaining the `olcina-ia` and `olcina` binary command names.
> Notation: Strict English EARS (`SHALL` / `SHALL NOT`).

## Package Metadata & Constants

- **R1:** The system SHALL set the `"name"` field in `packages/cli/package.json` to `"@carlos-olcina/ia"`.
- **R2:** The system SHALL retain `"publishConfig.access"` set to `"public"`, `"version"` set to `"0.1.0"`, `"private"` set to `false`, `"license"` set to `"MIT"`, `"files"` set to `["dist", "README.md", "LICENSE"]`, `"dependencies"` containing exclusively `"@clack/prompts"` and `"picocolors"`, and `"bin"` mapping both `"olcina-ia"` and `"olcina"` to `"./dist/cli.js"` in `packages/cli/package.json`.
- **R3:** The system SHALL omit provisional package-name wording from the `"description"` field in `packages/cli/package.json` while identifying the exposed binaries `"olcina-ia"` and `"olcina"`.
- **R4:** The system SHALL export `PACKAGE_NAME` with the value `"@carlos-olcina/ia"` from `packages/cli/src/const/package-name.const.ts`.
- **R5:** The system SHALL export `CLI_BIN_NAMES` with the readonly tuple `["olcina-ia", "olcina"]` from `packages/cli/src/const/cli-bin-names.const.ts`.

## CLI Output, Help Text & Build Tooling

- **R6:** WHEN the CLI executes with `--help` or `-h`, the system SHALL print `HELP_TEXT` listing the binary invocations `olcina-ia`, `olcina`, and `npx @carlos-olcina/ia` without bare `@carlos-olcina/ia` command lines and without provisional package-name wording.
- **R7:** WHEN the CLI executes with `--version` or `-v`, the system SHALL write `<PACKAGE_NAME> v<PACKAGE_VERSION>\n` (evaluating to `"@carlos-olcina/ia v0.1.0\n"` at version `0.1.0`) to stdout without any `"(provisional)"` suffix.
- **R8:** WHEN `formatBanner` renders the interactive header banner, the system SHALL include `"@carlos-olcina/ia"` and `"v<PACKAGE_VERSION>"` without any `"(provisional)"` suffix.
- **R9:** WHEN `runInteractiveFlow` renders completion or validation-error outro messages, the system SHALL reference the runnable binary command `"olcina-ia validate"` rather than `"@carlos-olcina/ia validate"`.
- **R10:** WHEN `formatOperationTextOutput` renders text output for `init` or `add` operations, the system SHALL prefix the status header with `"@carlos-olcina/ia <command> complete"` or `"@carlos-olcina/ia <command> (dry-run)"`.
- **R11:** WHEN `packages/cli/scripts/build.mjs` finishes building and validating bundled templates, the system SHALL write a stdout summary line starting with `"Built @carlos-olcina/ia:"`.
- **R12:** The system SHALL map the path alias `"@carlos-olcina/ia"` to `["./src/index.ts"]` in `packages/cli/tsconfig.json` without retaining the legacy `"olcina-ia"` path alias.

## Documentation

- **R13:** The system SHALL document `"@carlos-olcina/ia"` in scoped `npx`, global `npm install -g`, and ESM `import` examples inside `packages/cli/README.md`, list `"olcina-ia"` and `"olcina"` as the exposed binaries, omit provisional package-name notices, and state that `"@repo/agent-conf"` remains strictly private, zero-runtime-dependency, and read-only.
- **R14:** The system SHALL document `packages/cli` in `docs/architecture.md` under the package name `"@carlos-olcina/ia"` (with binaries `"olcina-ia"` and `"olcina"`), omit provisional package-name wording, and retain the boundary that `"@repo/agent-conf"` remains strictly private, zero-runtime-dependency, and read-only.

## Test Suite, Standalone Packaging & Modularity

- **R15:** The system SHALL import package symbols and types from `"@carlos-olcina/ia"` rather than `"olcina-ia"` across every test module and test helper in `packages/cli/tests/`.
- **R16:** WHEN `packages/cli/tests/pack-standalone.test.ts` runs `npm pack` on `packages/cli`, the system SHALL verify generation of the scoped tarball `"carlos-olcina-ia-0.1.0.tgz"`, unpack it into an isolated `"node_modules/@carlos-olcina/ia"` directory, execute both `"olcina-ia"` and `"olcina"` binaries, and import `"@carlos-olcina/ia"` from outside the monorepo with exclusively `"@clack/prompts"` and `"picocolors"` installed.
- **R17:** The system SHALL satisfy all existing SOLID modularity invariants enforced by `packages/cli/tests/modularity.test.ts` for `packages/cli`, including file-size bounds, function-count bounds, interface/const/error isolation, zero circular imports, and zero `"@repo/agent-conf"` leakage in emitted `dist/**/*.d.ts` files.
- **R18:** The system SHALL NOT retain stale references to `"olcina-ia"` as the npm package name outside binary command names and internal test identifiers in active files under `packages/cli/` (`package.json`, `tsconfig.json`, `scripts/build.mjs`, `README.md`, `src/**`, `tests/**`) or `docs/architecture.md`.

## Acceptance Criteria Traceability

| Feature Acceptance Criterion | Mapped Requirements |
| --- | --- |
| Set `packages/cli/package.json` `name` to `"@carlos-olcina/ia"` while keeping `publishConfig.access`, `version`, `MIT`, `files`, runtime deps, and `bin` entries | R1, R2, R3 |
| Update `PACKAGE_NAME`, keep `CLI_BIN_NAMES`, clarify package vs binary names, remove provisional-package-name wording, update `build.mjs` log and `tsconfig.json` alias | R4, R5, R6, R7, R8, R9, R10, R11, R12 |
| Update `packages/cli/README.md` and `docs/architecture.md` for `@carlos-olcina/ia` and `@repo/agent-conf` boundary | R13, R14 |
| Update all `packages/cli` tests/helpers (including scoped `pack-standalone.test.ts` layout) and preserve SOLID modularity invariants | R15, R16, R17 |
| Verify lint, typecheck, build, tests (including standalone pack), and confirm no stale active package-name references remain | R11, R17, R18 |
