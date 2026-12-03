import type {
  ProjectStackKind,
  StackDefaultsProfile,
} from "../../interfaces/index.js";

export const STACK_PROFILES: Readonly<
  Record<ProjectStackKind, StackDefaultsProfile>
> = {
  "node-ts": {
    primaryStack: "TypeScript / Node.js",
    architectureSummary: (projectName, pm) =>
      `${projectName} is organized as a modular TypeScript / Node.js codebase${pm !== "none" ? ` managed with ${pm}` : ""}.`,
    toolchainPrinciples: (pm) =>
      `Run workspace build, lint, typecheck, and test workflows through ${pm !== "none" ? pm : "npm"} scripts rather than ad-hoc untracked commands.`,
    layerBoundaries:
      "Keep domain logic in pure modules separated from transport, CLI, or UI entry points.",
    dependencyRules:
      "Maintain strict acyclic imports across modules and packages; never introduce circular dependencies.",
    codeQualityPrinciples:
      "Enforce strict TypeScript checks, explicit public contracts, and zero lint warnings.",
    antiPattern1:
      "Do not bypass TypeScript strict checking with `any` or disable linter rules without explicit justification.",
    antiPattern2:
      "Do not couple transport/IO adapters directly into core business logic modules.",
    typingConventions:
      "Enable strict TypeScript compiler checks; disallow `any` and explicitly type all public exports.",
    moduleNamingStyle: "kebab-case",
    moduleNamingExample: "auth.service.ts",
    utilNamingStyle: "kebab-case (*.util.ts)",
    utilNamingExample: "date-format.util.ts",
    typeNamingStyle: "PascalCase",
    typeNamingExample: "UserProfile",
    testFilePattern: "*.test.ts",
    testFileExample: "cli.test.ts",
    testCaseExample: "rejects invalid input with explicit error",
    errorHandlingNotes:
      "Throw typed domain errors and validate external inputs with narrowing at module boundaries.",
  },
  "node-js": {
    primaryStack: "JavaScript (ESM) / Node.js",
    architectureSummary: (projectName, pm) =>
      `${projectName} is organized as a modular ESM JavaScript / Node.js project${pm !== "none" ? ` managed with ${pm}` : ""}.`,
    toolchainPrinciples: (pm) =>
      `Execute checks and tests through ${pm !== "none" ? pm : "npm"} scripts defined in package.json.`,
    layerBoundaries:
      "Separate pure core domain modules from CLI, HTTP, or framework adapters.",
    dependencyRules:
      "Keep module dependency graphs strictly acyclic and minimize external runtime dependencies.",
    codeQualityPrinciples:
      "Validate boundary inputs explicitly and maintain clean ESLint/static checks with zero warnings.",
    antiPattern1:
      "Do not suppress linter warnings or leave unused debug statements in committed code.",
    antiPattern2:
      "Do not mix filesystem or HTTP side effects inside pure business rule helpers.",
    typingConventions:
      "Document public functions with clear JSDoc/ESM contracts and validate runtime arguments explicitly.",
    moduleNamingStyle: "kebab-case",
    moduleNamingExample: "auth.service.js",
    utilNamingStyle: "kebab-case (*.util.js)",
    utilNamingExample: "date-format.util.js",
    typeNamingStyle: "PascalCase",
    typeNamingExample: "UserProfile",
    testFilePattern: "*.test.js",
    testFileExample: "cli.test.js",
    testCaseExample: "rejects invalid input with explicit error",
    errorHandlingNotes:
      "Use explicit Error subclasses and structured exit codes for boundary failures.",
  },
  python: {
    primaryStack: "Python 3",
    architectureSummary: (projectName) =>
      `${projectName} is structured as a modular Python 3 codebase with dedicated source and test packages.`,
    toolchainPrinciples: () =>
      "Execute formatting, linting, static type checks, and tests consistently via the configured Python toolchain.",
    layerBoundaries:
      "Keep pure domain services independent from CLI, web framework, and persistence adapters.",
    dependencyRules:
      "Maintain acyclic package imports and isolate third-party integrations behind typed interfaces.",
    codeQualityPrinciples:
      "Require explicit type annotations, clean linting, and deterministic unit/integration tests.",
    antiPattern1:
      "Do not catch bare `Exception` silently or skip static type checks.",
    antiPattern2:
      "Do not leak framework request/response objects into domain services.",
    typingConventions:
      "Annotate all public function parameters and return types using standard Python type hints.",
    moduleNamingStyle: "snake_case",
    moduleNamingExample: "auth_service.py",
    utilNamingStyle: "snake_case",
    utilNamingExample: "date_format.py",
    typeNamingStyle: "PascalCase",
    typeNamingExample: "UserProfile",
    testFilePattern: "test_*.py",
    testFileExample: "test_cli.py",
    testCaseExample: "test_rejects_invalid_input_with_explicit_error",
    errorHandlingNotes:
      "Raise explicit domain exception classes and preserve root causes with `raise ... from err`.",
  },
  go: {
    primaryStack: "Go",
    architectureSummary: (projectName) =>
      `${projectName} follows standard Go package layout separating command entry points from internal domain packages.`,
    toolchainPrinciples: () =>
      "Use standard `go` tooling (`gofmt`, `go vet`, `go test`, `go build`) and configured linters consistently.",
    layerBoundaries:
      "Keep `internal/` domain packages decoupled from CLI/HTTP delivery handlers.",
    dependencyRules:
      "Enforce acyclic package dependencies and accept interfaces where abstractions cross boundaries.",
    codeQualityPrinciples:
      "Follow idiomatic Go formatting, explicit error wrapping, and table-driven test suites.",
    antiPattern1:
      "Do not ignore returned `error` values or rely on `panic` for expected operational errors.",
    antiPattern2:
      "Do not share mutable package-level global state across concurrent code paths.",
    typingConventions:
      "Define narrow interfaces at consumer boundaries and exported structs with explicit field types.",
    moduleNamingStyle: "lowercase package names",
    moduleNamingExample: "auth.go",
    utilNamingStyle: "lowercase package files",
    utilNamingExample: "format.go",
    typeNamingStyle: "PascalCase",
    typeNamingExample: "UserProfile",
    testFilePattern: "*_test.go",
    testFileExample: "cli_test.go",
    testCaseExample: "TestRejectsInvalidInputWithExplicitError",
    errorHandlingNotes:
      'Return errors explicitly and wrap context with `fmt.Errorf("...: %w", err)`.',
  },
  rust: {
    primaryStack: "Rust",
    architectureSummary: (projectName) =>
      `${projectName} is organized as a Cargo-managed Rust project separating core domain modules from binary entry points.`,
    toolchainPrinciples: () =>
      "Verify every change through `cargo fmt`, `cargo clippy`, `cargo check`, and `cargo test`.",
    layerBoundaries:
      "Keep pure domain types and logic isolated from CLI, network, or filesystem I/O adapters.",
    dependencyRules:
      "Maintain clean crate/module boundaries and avoid unnecessary cyclic internal dependencies.",
    codeQualityPrinciples:
      "Treat Clippy warnings as errors and enforce total Result-based error handling.",
    antiPattern1:
      "Do not call `.unwrap()` or `.expect()` in production paths without an invariant proof.",
    antiPattern2:
      "Do not leak I/O or serialization errors unmapped across domain boundaries.",
    typingConventions:
      "Model invariants with strong Rust types, enums, and explicit `Result<T, E>` signatures.",
    moduleNamingStyle: "snake_case",
    moduleNamingExample: "auth_service.rs",
    utilNamingStyle: "snake_case",
    utilNamingExample: "format.rs",
    typeNamingStyle: "PascalCase",
    typeNamingExample: "UserProfile",
    testFilePattern: "tests/*.rs",
    testFileExample: "tests/cli.rs",
    testCaseExample: "rejects_invalid_input_with_explicit_error",
    errorHandlingNotes:
      "Propagate structured error enums via `Result` and the `?` operator instead of panicking.",
  },
  generic: {
    primaryStack: "Project primary stack",
    architectureSummary: (projectName) =>
      `${projectName} separates core domain logic, boundary adapters, and automated verification checks.`,
    toolchainPrinciples: () =>
      "Execute build, lint, static check, and test tasks using the repository's configured commands.",
    layerBoundaries:
      "Keep core domain logic independent from transport, CLI, or user-interface adapters.",
    dependencyRules:
      "Keep module dependencies acyclic and avoid unnecessary third-party coupling.",
    codeQualityPrinciples:
      "Enforce strict static checks, clear contracts, and automated test coverage before closing tasks.",
    antiPattern1:
      "Do not bypass configured lint or test checks before declaring a task complete.",
    antiPattern2:
      "Do not mix transport parsing or side effects directly into pure domain logic.",
    typingConventions:
      "Use the strictest type annotations and boundary validation contracts supported by the project stack.",
    moduleNamingStyle: "kebab-case",
    moduleNamingExample: "auth.service",
    utilNamingStyle: "kebab-case",
    utilNamingExample: "date-format.util",
    typeNamingStyle: "PascalCase",
    typeNamingExample: "UserProfile",
    testFilePattern: "*.test.*",
    testFileExample: "cli.test",
    testCaseExample: "rejects invalid input with explicit error",
    errorHandlingNotes:
      "Return or raise explicit typed errors at boundaries without swallowing failures.",
  },
};
