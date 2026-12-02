import type {
  PackageJsonManifest,
  PackageManagerKind,
  ProjectStackKind,
  SuggestedCommands,
} from "../../interfaces/index.js";
import { hasDependency } from "./manifests.js";

const STATIC_STACK_COMMANDS: Readonly<
  Partial<Record<ProjectStackKind, SuggestedCommands>>
> = {
  go: {
    lint: "golangci-lint run",
    typecheck: "go vet ./...",
    test: "go test ./...",
    build: "go build ./...",
    format: "gofmt -w .",
  },
  rust: {
    lint: "cargo clippy -- -D warnings",
    typecheck: "cargo check",
    test: "cargo test",
    build: "cargo build",
    format: "cargo fmt",
  },
  generic: {
    lint: "make lint",
    typecheck: "make typecheck",
    test: "make test",
    build: "make build",
    format: "make format",
  },
};

const EXEC_PREFIX_BY_PM: Readonly<Record<PackageManagerKind, string>> = {
  pnpm: "pnpm exec",
  yarn: "yarn",
  bun: "bunx",
  npm: "npx",
  none: "npx",
};

function readPackageScript(
  pkg: PackageJsonManifest | undefined,
  names: readonly string[],
): string | undefined {
  if (pkg?.scripts === undefined) {
    return undefined;
  }
  for (const key of names) {
    const raw = pkg.scripts[key];
    if (typeof raw === "string" && raw.trim().length > 0) {
      return key;
    }
  }
  return undefined;
}

function formatPmScript(pm: PackageManagerKind, scriptName: string): string {
  if (pm === "pnpm") {
    return `pnpm ${scriptName}`;
  }
  if (pm === "yarn") {
    return `yarn ${scriptName}`;
  }
  if (pm === "bun") {
    return `bun run ${scriptName}`;
  }
  if (scriptName === "test") {
    return "npm test";
  }
  return `npm run ${scriptName}`;
}

function detectNodeCommands(
  stack: "node-ts" | "node-js",
  pm: PackageManagerKind,
  pkg: PackageJsonManifest | undefined,
): SuggestedCommands {
  const lintScript = readPackageScript(pkg, ["lint"]);
  const typecheckScript = readPackageScript(pkg, [
    "check-types",
    "typecheck",
    "type-check",
  ]);
  const testScript = readPackageScript(pkg, ["test"]);
  const rawTestValue =
    testScript !== undefined && pkg?.scripts !== undefined
      ? String(pkg.scripts[testScript] ?? "")
      : "";
  const isDefaultNpmTestError =
    rawTestValue.includes("no test specified") &&
    rawTestValue.includes("exit 1");
  const buildScript = readPackageScript(pkg, ["build"]);
  const formatScript = readPackageScript(pkg, ["format", "fmt"]);
  const execPrefix = EXEC_PREFIX_BY_PM[pm];

  return {
    lint:
      lintScript !== undefined
        ? formatPmScript(pm, lintScript)
        : hasDependency(pkg, "eslint")
          ? `${execPrefix} eslint .`
          : stack === "node-ts"
            ? `${execPrefix} tsc --noEmit`
            : "node --check index.js",
    typecheck:
      typecheckScript !== undefined
        ? formatPmScript(pm, typecheckScript)
        : stack === "node-ts"
          ? `${execPrefix} tsc --noEmit`
          : "node --check index.js",
    test:
      testScript !== undefined && !isDefaultNpmTestError
        ? formatPmScript(pm, testScript)
        : "node --test",
    build:
      buildScript !== undefined
        ? formatPmScript(pm, buildScript)
        : stack === "node-ts"
          ? `${execPrefix} tsc --noEmit`
          : "node --version",
    format:
      formatScript !== undefined
        ? formatPmScript(pm, formatScript)
        : `${execPrefix} prettier --write .`,
  };
}

function detectPythonCommands(
  pyprojectContent: string | undefined,
): SuggestedCommands {
  const hasPyright =
    pyprojectContent !== undefined && /\bpyright\b/i.test(pyprojectContent);
  const hasUv =
    pyprojectContent !== undefined && /\buv\b/i.test(pyprojectContent);
  const runner = hasUv ? "uv run " : "";
  return {
    lint: `${runner}ruff check .`,
    typecheck: `${runner}${hasPyright ? "pyright" : "mypy src"}`,
    test: `${runner}pytest`,
    build: `${runner}python -m build`,
    format: `${runner}ruff format .`,
  };
}

export function detectCommands(
  stack: ProjectStackKind,
  pm: PackageManagerKind,
  pkg: PackageJsonManifest | undefined,
  pyprojectContent: string | undefined,
): SuggestedCommands {
  if (stack === "node-ts" || stack === "node-js") {
    return detectNodeCommands(stack, pm, pkg);
  }
  if (stack === "python") {
    return detectPythonCommands(pyprojectContent);
  }
  return (
    STATIC_STACK_COMMANDS[stack] ??
    (STATIC_STACK_COMMANDS.generic as SuggestedCommands)
  );
}
