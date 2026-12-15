import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import * as olcinaApi from "@carlos-olcina/ia";
import {
  type InterfaceDeclaration,
  type Node,
  type SourceFile,
  SyntaxKind,
} from "typescript/unstable/ast";
import {
  isArrowFunction,
  isExportDeclaration,
  isFunctionDeclaration,
  isFunctionExpression,
  isImportDeclaration,
  isInterfaceDeclaration,
  isStringLiteral,
  isVariableStatement,
} from "typescript/unstable/ast/is";
import { API, type Program, type Snapshot } from "typescript/unstable/sync";
import { CLI_PACKAGE_ROOT, REPO_ROOT } from "./helpers.ts";

const SRC_ROOT = path.join(CLI_PACKAGE_ROOT, "src");
const INTERFACES_DIR = path.join(SRC_ROOT, "interfaces");
const CONST_DIR = path.join(SRC_ROOT, "const");
const ERRORS_DIR = path.join(SRC_ROOT, "errors");
const TSCONFIG_BUILD_PATH = path.join(CLI_PACKAGE_ROOT, "tsconfig.build.json");

const DECLARATIVE_LINE_EXCLUSIONS = new Set([
  "core/placeholders/stack-profiles.ts",
]);

const EXPECTED_INTERFACE_FILES = [
  "index.ts",
  "platforms.interface.ts",
  "adapter.interface.ts",
  "harness.interface.ts",
  "merge.interface.ts",
  "validation.interface.ts",
  "tui.interface.ts",
  "cli.interface.ts",
] as const;

const EXPECTED_CONST_FILES = [
  "index.ts",
  "package-name.const.ts",
  "cli-bin-names.const.ts",
  "package-version.const.ts",
  "agent-platforms.const.ts",
  "sdd-agents.const.ts",
  "platform-entry-files.const.ts",
  "platform-metadata.const.ts",
  "platform-template-files.const.ts",
  "adapter-placeholder-keys.const.ts",
  "core-invariant-files.const.ts",
  "adapter-files.const.ts",
  "placeholder-regex.const.ts",
  "todo-adapter-regex.const.ts",
  "verification-pending-markers.const.ts",
  "default-description.const.ts",
  "help-text.const.ts",
] as const;

const EXPECTED_CONST_EXPORTS = [
  "ADAPTER_FILES",
  "ADAPTER_PLACEHOLDER_KEYS",
  "AGENT_PLATFORMS",
  "CLI_BIN_NAMES",
  "CORE_INVARIANT_FILES",
  "DEFAULT_DESCRIPTION",
  "HELP_TEXT",
  "PACKAGE_NAME",
  "PACKAGE_VERSION",
  "PLACEHOLDER_REGEX",
  "PLATFORM_ENTRY_FILES",
  "PLATFORM_METADATA",
  "PLATFORM_TEMPLATE_FILES",
  "SDD_AGENTS",
  "TODO_ADAPTER_REGEX",
  "VERIFICATION_PENDING_MARKERS",
] as const;

const EXPECTED_ERROR_FILES = [
  "index.ts",
  "cli-usage.error.ts",
  "cli-cancelled.error.ts",
  "config-conflict.error.ts",
  "template-resolution.error.ts",
  "harness-validation.error.ts",
] as const;

const EXPECTED_ERROR_EXPORTS = [
  "CliUsageError",
  "CliCancelledError",
  "ConfigConflictError",
  "TemplateResolutionError",
  "HarnessValidationError",
] as const;

const EXPECTED_DECOMPOSED_FILES = [
  "const/index.ts",
  "errors/index.ts",
  "validator/bridge.ts",
  "validator/parsers.ts",
  "core/fs.util.ts",
  "core/plan-paths.util.ts",
  "core/merge/agent-collision.util.ts",
  "core/merge/dsh-cordis-rules.util.ts",
  "core/merge/frontmatter-merge.util.ts",
  "core/merge/json-merge.util.ts",
  "core/merge/markdown-merge.util.ts",
  "core/merge/toml-merge.util.ts",
  "core/merge/yaml-merge.util.ts",
  "core/merge/yaml-serialize.util.ts",
  "core/merge/index.ts",
  "core/detect/manifests.ts",
  "core/detect/commands.ts",
  "core/detect/tree.ts",
  "core/detect/index.ts",
  "core/placeholders/stack-profiles.ts",
  "core/placeholders/validation.ts",
  "core/placeholders/render.ts",
  "core/placeholders/index.ts",
  "core/platforms/shared.ts",
  "core/platforms/registry.ts",
  "core/platforms/index.ts",
  "core/platforms/strategies/agents.strategy.ts",
  "core/platforms/strategies/claude.strategy.ts",
  "core/platforms/strategies/codex.strategy.ts",
  "core/platforms/strategies/gemini.strategy.ts",
  "core/platforms/strategies/opencode.strategy.ts",
  "core/platforms/strategies/dsh.strategy.ts",
  "core/platforms/strategies/junie.strategy.ts",
  "core/platforms/strategies/cursor.strategy.ts",
  "core/platforms/strategies/github.strategy.ts",
  "ui/clack-adapter.ts",
  "ui/steps/select-platforms.ts",
  "ui/steps/configure-adapter.ts",
  "ui/steps/resolve-conflicts.ts",
  "ui/prompts.ts",
  "cli/args.ts",
  "cli/commands.ts",
  "cli.ts",
  "index.ts",
] as const;

function collectTypeScriptFiles(dirPath: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTypeScriptFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function toPosixRel(filePath: string): string {
  return path.relative(SRC_ROOT, filePath).split(path.sep).join("/");
}

function getSourceFile(program: Program, filePath: string): SourceFile {
  const sourceFile = program.getSourceFile(filePath);
  assert.ok(
    sourceFile !== undefined,
    `Expected TypeScript compiler program to include "${toPosixRel(filePath)}".`,
  );
  return sourceFile;
}

function countModuleScopeFunctions(sourceFile: SourceFile): number {
  let count = 0;
  for (const statement of sourceFile.statements) {
    if (isFunctionDeclaration(statement)) {
      count += 1;
      continue;
    }
    if (isVariableStatement(statement)) {
      for (const decl of statement.declarationList.declarations) {
        if (
          decl.initializer !== undefined &&
          (isArrowFunction(decl.initializer) ||
            isFunctionExpression(decl.initializer))
        ) {
          count += 1;
        }
      }
    }
  }
  return count;
}

function isExportedInterface(node: InterfaceDeclaration): boolean {
  return (
    node.modifiers?.some((mod) => mod.kind === SyntaxKind.ExportKeyword) ??
    false
  );
}

function collectInterfaceDeclarations(
  sourceFile: SourceFile,
): { readonly name: string; readonly exported: boolean }[] {
  const found: { readonly name: string; readonly exported: boolean }[] = [];

  function visit(node: Node): void {
    if (isInterfaceDeclaration(node)) {
      found.push({
        name: node.name.text,
        exported: isExportedInterface(node),
      });
    }
    node.forEachChild(visit);
  }

  visit(sourceFile);
  return found;
}

function getRelativeModuleSpecifiers(sourceFile: SourceFile): string[] {
  const specifiers: string[] = [];
  for (const stmt of sourceFile.statements) {
    if (isImportDeclaration(stmt) && isStringLiteral(stmt.moduleSpecifier)) {
      specifiers.push(stmt.moduleSpecifier.text);
    } else if (
      isExportDeclaration(stmt) &&
      stmt.moduleSpecifier !== undefined &&
      isStringLiteral(stmt.moduleSpecifier)
    ) {
      specifiers.push(stmt.moduleSpecifier.text);
    }
  }
  return specifiers;
}

function resolveRelativeSourceTarget(
  fromFile: string,
  specifier: string,
): string | undefined {
  if (!specifier.startsWith(".")) {
    return undefined;
  }
  const withoutJsExt = specifier.endsWith(".js")
    ? `${specifier.slice(0, -3)}.ts`
    : specifier;
  const candidate = path.resolve(path.dirname(fromFile), withoutJsExt);
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  const indexCandidate = path.join(
    path.resolve(path.dirname(fromFile), specifier),
    "index.ts",
  );
  return fs.existsSync(indexCandidate) ? indexCandidate : undefined;
}

function findCircularImportCycle(
  program: Program,
  sourceFiles: readonly string[],
): string[] | undefined {
  const adjacency = new Map<string, readonly string[]>();
  for (const filePath of sourceFiles) {
    const sourceFile = getSourceFile(program, filePath);
    const targets: string[] = [];
    for (const specifier of getRelativeModuleSpecifiers(sourceFile)) {
      const target = resolveRelativeSourceTarget(filePath, specifier);
      if (target !== undefined) {
        targets.push(target);
      }
    }
    adjacency.set(filePath, targets);
  }

  const state = new Map<string, "visiting" | "visited">();
  const stack: string[] = [];

  function dfs(node: string): string[] | undefined {
    state.set(node, "visiting");
    stack.push(node);

    for (const neighbor of adjacency.get(node) ?? []) {
      const neighborState = state.get(neighbor);
      if (neighborState === "visiting") {
        const startIdx = stack.indexOf(neighbor);
        return [...stack.slice(startIdx), neighbor].map(toPosixRel);
      }
      if (neighborState === undefined) {
        const found = dfs(neighbor);
        if (found !== undefined) {
          return found;
        }
      }
    }

    stack.pop();
    state.set(node, "visited");
    return undefined;
  }

  for (const filePath of sourceFiles) {
    if (state.get(filePath) === undefined) {
      const cycle = dfs(filePath);
      if (cycle !== undefined) {
        return cycle;
      }
    }
  }
  return undefined;
}

describe("SOLID modular decomposition, interface isolation, const isolation, errors isolation, and clean code bounds", () => {
  let api: API | undefined;
  let snapshot: Snapshot | undefined;
  let program: Program;

  before(() => {
    api = new API({ cwd: CLI_PACKAGE_ROOT });
    snapshot = api.updateSnapshot({ openProject: TSCONFIG_BUILD_PATH });
    const project = snapshot.getProject(TSCONFIG_BUILD_PATH);
    assert.ok(
      project !== undefined,
      "Expected TypeScript project for packages/cli/tsconfig.build.json.",
    );
    program = project.program;
  });

  after(() => {
    snapshot?.dispose();
    api?.close();
  });

  it("enforces <= 250 lines across behavioral, constant, and error modules and <= 8 functions per file across packages/cli/src (R27, R30, R31)", () => {
    const sourceFiles = collectTypeScriptFiles(SRC_ROOT);
    assert.ok(sourceFiles.length >= EXPECTED_DECOMPOSED_FILES.length);

    for (const filePath of sourceFiles) {
      const rel = toPosixRel(filePath);
      const raw = fs.readFileSync(filePath, "utf8");
      const lineCount = raw.split(/\r?\n/).length;
      const sourceFile = getSourceFile(program, filePath);
      const fnCount = countModuleScopeFunctions(sourceFile);

      assert.ok(
        fnCount <= 8,
        `File "${rel}" declares ${String(fnCount)} module-scope functions (limit: 8).`,
      );

      const isInterfaceFile = rel.startsWith("interfaces/");
      if (isInterfaceFile) {
        assert.equal(
          fnCount,
          0,
          `Interface module "${rel}" must not declare runtime functions.`,
        );
      } else if (!DECLARATIVE_LINE_EXCLUSIONS.has(rel)) {
        assert.ok(
          lineCount <= 250,
          `Module "${rel}" has ${String(lineCount)} lines (limit: 250).`,
        );
      }
    }
  });

  it("removes legacy monoliths and preserves decomposed SRP modules, DRY fs.util reuse, and public exports/binary (R1, R4, R18, R27, R30, R31)", () => {
    for (const removedRel of [
      "constants.ts",
      "types.ts",
      "errors.ts",
      "core/detect.ts",
      "core/placeholders.ts",
    ]) {
      assert.equal(
        fs.existsSync(path.join(SRC_ROOT, removedRel)),
        false,
        `Legacy monolithic file "src/${removedRel}" must be deleted.`,
      );
    }

    for (const expectedRel of EXPECTED_DECOMPOSED_FILES) {
      assert.equal(
        fs.existsSync(path.join(SRC_ROOT, expectedRel)),
        true,
        `Missing decomposed module "src/${expectedRel}".`,
      );
    }

    const dryConsumers = [
      "core/detect/manifests.ts",
      "core/detect/tree.ts",
      "core/detect/index.ts",
      "core/plan-paths.util.ts",
      "core/planner.ts",
      "validator/bridge.ts",
    ];
    const forbiddenDuplicateHelpers = new Set([
      "isExistingFile",
      "isExistingDirectory",
      "readTextIfFile",
      "hasFile",
      "hasDirectory",
    ]);

    for (const consumerRel of dryConsumers) {
      const sourceFile = getSourceFile(
        program,
        path.join(SRC_ROOT, consumerRel),
      );
      let importsFsUtil = false;

      for (const stmt of sourceFile.statements) {
        if (
          isImportDeclaration(stmt) &&
          isStringLiteral(stmt.moduleSpecifier) &&
          stmt.moduleSpecifier.text.endsWith("fs.util.js")
        ) {
          importsFsUtil = true;
        }
        if (
          isFunctionDeclaration(stmt) &&
          stmt.name !== undefined &&
          forbiddenDuplicateHelpers.has(stmt.name.text)
        ) {
          assert.fail(
            `Module "src/${consumerRel}" must reuse core/fs.util.ts instead of defining "${stmt.name.text}".`,
          );
        }
        if (isVariableStatement(stmt)) {
          for (const decl of stmt.declarationList.declarations) {
            if (
              "text" in decl.name &&
              typeof decl.name.text === "string" &&
              forbiddenDuplicateHelpers.has(decl.name.text)
            ) {
              assert.fail(
                `Module "src/${consumerRel}" must reuse core/fs.util.ts instead of defining "${decl.name.text}".`,
              );
            }
          }
        }
      }

      assert.equal(
        importsFsUtil,
        true,
        `Module "src/${consumerRel}" must import shared helpers from core/fs.util.js.`,
      );
    }

    const cliPkg = JSON.parse(
      fs.readFileSync(path.join(CLI_PACKAGE_ROOT, "package.json"), "utf8"),
    ) as { bin?: Record<string, string> };
    assert.equal(cliPkg.bin?.["olcina-ia"], "./dist/cli.js");
    assert.equal(cliPkg.bin?.olcina, "./dist/cli.js");
    assert.equal(
      fs.existsSync(path.join(CLI_PACKAGE_ROOT, "dist/cli.js")),
      true,
    );
    assert.equal(
      fs.existsSync(path.join(CLI_PACKAGE_ROOT, "dist/index.js")),
      true,
    );
    assert.equal(
      fs.existsSync(path.join(CLI_PACKAGE_ROOT, "dist/index.d.ts")),
      true,
    );

    for (const symbol of [
      "runCli",
      "initHarness",
      "addPlatforms",
      "planHarnessInstallation",
      "validateProjectHarness",
      "detectProjectContext",
      "buildDefaultAdapterValues",
      "renderTemplateString",
      "validateVerificationCommand",
      "extractManagedBlocks",
      "preserveManagedBlocks",
      "formatCliValidationReport",
      "AGENT_PLATFORMS",
      "CLI_BIN_NAMES",
      "PACKAGE_NAME",
      "PACKAGE_VERSION",
      "PLATFORM_ENTRY_FILES",
      "PLATFORM_METADATA",
      "PLATFORM_STRATEGIES",
      "createPlatformStrategyRegistry",
      "getPlatformStrategy",
      "ADAPTER_PLACEHOLDER_KEYS",
      "SDD_AGENTS",
      "CliUsageError",
      "CliCancelledError",
      "ConfigConflictError",
      "TemplateResolutionError",
      "HarnessValidationError",
    ] as const) {
      assert.ok(
        symbol in olcinaApi,
        `Expected public export "${symbol}" from @carlos-olcina/ia.`,
      );
    }
  });

  it("isolates exported and shared interfaces in src/interfaces/ and re-exports contracts via src/index.ts without @repo/agent-conf leakage (R18, R28)", () => {
    assert.equal(fs.existsSync(INTERFACES_DIR), true);
    for (const fileName of EXPECTED_INTERFACE_FILES) {
      const fullPath = path.join(INTERFACES_DIR, fileName);
      assert.equal(
        fs.existsSync(fullPath),
        true,
        `Missing interface module "src/interfaces/${fileName}".`,
      );
      const raw = fs.readFileSync(fullPath, "utf8");
      assert.doesNotMatch(
        raw,
        /@repo\/agent-conf/,
        `Interface module "${fileName}" must not reference @repo/agent-conf.`,
      );
    }

    const sourceFiles = collectTypeScriptFiles(SRC_ROOT);
    for (const filePath of sourceFiles) {
      const rel = toPosixRel(filePath);
      if (rel.startsWith("interfaces/")) {
        continue;
      }
      const sourceFile = getSourceFile(program, filePath);
      const interfaces = collectInterfaceDeclarations(sourceFile);
      const exportedInterfaces = interfaces.filter((item) => item.exported);
      assert.equal(
        exportedInterfaces.length,
        0,
        `Behavioral module "src/${rel}" must not declare export interface (${exportedInterfaces.map((i) => i.name).join(", ")}).`,
      );
      assert.equal(
        interfaces.length,
        0,
        `Behavioral module "src/${rel}" must keep interfaces inside src/interfaces/ (${interfaces.map((i) => i.name).join(", ")}).`,
      );
    }

    const indexSource = getSourceFile(program, path.join(SRC_ROOT, "index.ts"));
    const reexportsFromInterfaces = indexSource.statements.some(
      (stmt) =>
        isExportDeclaration(stmt) &&
        stmt.moduleSpecifier !== undefined &&
        isStringLiteral(stmt.moduleSpecifier) &&
        stmt.moduleSpecifier.text === "./interfaces/index.js",
    );
    assert.equal(
      reexportsFromInterfaces,
      true,
      "src/index.ts must re-export public types/interfaces from ./interfaces/index.js.",
    );

    const distInterfacesDir = path.join(CLI_PACKAGE_ROOT, "dist/interfaces");
    assert.equal(fs.existsSync(distInterfacesDir), true);
    for (const dtsName of fs.readdirSync(distInterfacesDir)) {
      if (!dtsName.endsWith(".d.ts")) {
        continue;
      }
      const dtsContent = fs.readFileSync(
        path.join(distInterfacesDir, dtsName),
        "utf8",
      );
      assert.doesNotMatch(dtsContent, /@repo\/agent-conf/);
    }
  });

  it("isolates all CLI and harness constants in src/const/*.const.ts with barrel src/const/index.ts and zero circular imports across src/ (R18, R27, R30)", () => {
    assert.equal(fs.existsSync(path.join(SRC_ROOT, "constants.ts")), false);
    assert.equal(fs.existsSync(CONST_DIR), true);

    const actualConstFiles = fs
      .readdirSync(CONST_DIR)
      .filter((name) => name.endsWith(".ts"))
      .sort();
    assert.deepEqual(actualConstFiles, [...EXPECTED_CONST_FILES].sort());

    for (const constFile of EXPECTED_CONST_FILES) {
      const fullPath = path.join(CONST_DIR, constFile);
      assert.equal(
        fs.existsSync(fullPath),
        true,
        `Missing constant module "src/const/${constFile}".`,
      );
      const sourceFile = getSourceFile(program, fullPath);
      const specifiers = getRelativeModuleSpecifiers(sourceFile);

      if (constFile === "index.ts") {
        assert.equal(
          countModuleScopeFunctions(sourceFile),
          0,
          "src/const/index.ts must be a pure barrel without runtime functions.",
        );
        continue;
      }

      for (const specifier of specifiers) {
        assert.doesNotMatch(
          specifier,
          /^(?:\.\/index\.js|.*\/const\/index\.js)$/,
          `Constant module "src/const/${constFile}" must not import const/index.js.`,
        );
      }

      if (constFile === "sdd-agents.const.ts") {
        assert.deepEqual(specifiers, ["../interfaces/index.js"]);
      }

      if (
        constFile === "platform-entry-files.const.ts" ||
        constFile === "platform-metadata.const.ts" ||
        constFile === "platform-template-files.const.ts"
      ) {
        assert.ok(
          specifiers.includes("../core/platforms/registry.js"),
          `Derived constant "src/const/${constFile}" must import PLATFORM_STRATEGIES from ../core/platforms/registry.js.`,
        );
        const raw = fs.readFileSync(fullPath, "utf8");
        assert.match(raw, /PLATFORM_STRATEGIES/);
        assert.doesNotMatch(raw, /agents\/rules\/sdd-leader\.md/);
      }
    }

    const constBarrelRaw = fs.readFileSync(
      path.join(CONST_DIR, "index.ts"),
      "utf8",
    );
    for (const exportName of EXPECTED_CONST_EXPORTS) {
      assert.match(
        constBarrelRaw,
        new RegExp(`\\b${exportName}\\b`),
        `src/const/index.ts must re-export ${exportName}.`,
      );
    }

    const versionConstRaw = fs.readFileSync(
      path.join(CONST_DIR, "package-version.const.ts"),
      "utf8",
    );
    assert.match(
      versionConstRaw,
      /new URL\("\.\.\/\.\.\/package\.json",\s*import\.meta\.url\)/,
    );

    const manifestsRaw = fs.readFileSync(
      path.join(SRC_ROOT, "core/detect/manifests.ts"),
      "utf8",
    );
    assert.doesNotMatch(manifestsRaw, /\bconst\s+DEFAULT_DESCRIPTION\b/);
    assert.match(manifestsRaw, /from "\.\.\/\.\.\/const\/index\.js"/);

    const argsRaw = fs.readFileSync(path.join(SRC_ROOT, "cli/args.ts"), "utf8");
    assert.doesNotMatch(argsRaw, /\bconst\s+HELP_TEXT\b/);
    assert.match(argsRaw, /from "\.\.\/const\/index\.js"/);

    const cliRaw = fs.readFileSync(path.join(SRC_ROOT, "cli.ts"), "utf8");
    assert.match(cliRaw, /from "\.\/const\/index\.js"/);
    assert.match(cliRaw, /\bHELP_TEXT\b/);

    const indexSource = getSourceFile(program, path.join(SRC_ROOT, "index.ts"));
    const reexportsFromConst = indexSource.statements.some(
      (stmt) =>
        isExportDeclaration(stmt) &&
        stmt.moduleSpecifier !== undefined &&
        isStringLiteral(stmt.moduleSpecifier) &&
        stmt.moduleSpecifier.text === "./const/index.js",
    );
    assert.equal(
      reexportsFromConst,
      true,
      "src/index.ts must re-export public constants from ./const/index.js.",
    );

    const cycle = findCircularImportCycle(
      program,
      collectTypeScriptFiles(SRC_ROOT),
    );
    assert.equal(
      cycle,
      undefined,
      `Circular import cycle detected under packages/cli/src/: ${cycle?.join(" -> ") ?? ""}`,
    );
  });

  it("isolates all custom error classes in src/errors/*.error.ts with barrel src/errors/index.ts and zero circular imports across src/ (R18, R27, R31)", () => {
    assert.equal(fs.existsSync(path.join(SRC_ROOT, "errors.ts")), false);
    assert.equal(fs.existsSync(ERRORS_DIR), true);

    const actualErrorFiles = fs
      .readdirSync(ERRORS_DIR)
      .filter((name) => name.endsWith(".ts"))
      .sort();
    assert.deepEqual(actualErrorFiles, [...EXPECTED_ERROR_FILES].sort());

    for (const errorFile of EXPECTED_ERROR_FILES) {
      const fullPath = path.join(ERRORS_DIR, errorFile);
      assert.equal(
        fs.existsSync(fullPath),
        true,
        `Missing error module "src/errors/${errorFile}".`,
      );
      const sourceFile = getSourceFile(program, fullPath);
      const specifiers = getRelativeModuleSpecifiers(sourceFile);

      if (errorFile === "index.ts") {
        assert.equal(
          countModuleScopeFunctions(sourceFile),
          0,
          "src/errors/index.ts must be a pure barrel without runtime functions.",
        );
        const hasClass = sourceFile.statements.some(
          (stmt) => stmt.kind === SyntaxKind.ClassDeclaration,
        );
        assert.equal(
          hasClass,
          false,
          "src/errors/index.ts must not declare classes directly.",
        );
        continue;
      }

      for (const specifier of specifiers) {
        assert.doesNotMatch(
          specifier,
          /^(?:\.\/index\.js|.*\/errors\/index\.js)$/,
          `Error module "src/errors/${errorFile}" must not import errors/index.js.`,
        );
      }

      if (
        errorFile === "harness-validation.error.ts" ||
        errorFile === "config-conflict.error.ts"
      ) {
        assert.deepEqual(specifiers, ["../interfaces/index.js"]);
      } else {
        assert.deepEqual(specifiers, []);
      }

      const raw = fs.readFileSync(fullPath, "utf8");
      assert.doesNotMatch(raw, /@repo\/agent-conf/);
    }

    const errorsBarrelRaw = fs.readFileSync(
      path.join(ERRORS_DIR, "index.ts"),
      "utf8",
    );
    for (const exportName of EXPECTED_ERROR_EXPORTS) {
      assert.match(
        errorsBarrelRaw,
        new RegExp(`\\b${exportName}\\b`),
        `src/errors/index.ts must re-export ${exportName}.`,
      );
    }

    const errorConsumers = [
      "cli.ts",
      "cli/args.ts",
      "core/plan-paths.util.ts",
      "core/planner.ts",
      "core/merge/json-merge.util.ts",
      "core/merge/toml-merge.util.ts",
      "core/merge/yaml-merge.util.ts",
      "core/merge/frontmatter-merge.util.ts",
      "core/merge/agent-collision.util.ts",
      "core/placeholders/render.ts",
      "core/platforms/registry.ts",
      "ui/clack-adapter.ts",
      "validator/bridge.ts",
    ];
    for (const consumerRel of errorConsumers) {
      const sourceFile = getSourceFile(
        program,
        path.join(SRC_ROOT, consumerRel),
      );
      const specifiers = getRelativeModuleSpecifiers(sourceFile);
      assert.ok(
        specifiers.some((spec) => spec.endsWith("errors/index.js")),
        `Module "src/${consumerRel}" must import errors from errors/index.js.`,
      );
      assert.equal(
        specifiers.some((spec) => /(?:^|\/)errors\.js$/.test(spec)),
        false,
        `Module "src/${consumerRel}" must not import legacy errors.js.`,
      );
    }

    const indexSource = getSourceFile(program, path.join(SRC_ROOT, "index.ts"));
    const reexportsFromErrors = indexSource.statements.some(
      (stmt) =>
        isExportDeclaration(stmt) &&
        stmt.moduleSpecifier !== undefined &&
        isStringLiteral(stmt.moduleSpecifier) &&
        stmt.moduleSpecifier.text === "./errors/index.js",
    );
    assert.equal(
      reexportsFromErrors,
      true,
      "src/index.ts must re-export custom errors from ./errors/index.js.",
    );

    const distErrorsDir = path.join(CLI_PACKAGE_ROOT, "dist/errors");
    assert.equal(fs.existsSync(distErrorsDir), true);
    for (const dtsName of fs.readdirSync(distErrorsDir)) {
      if (!dtsName.endsWith(".d.ts")) {
        continue;
      }
      const dtsContent = fs.readFileSync(
        path.join(distErrorsDir, dtsName),
        "utf8",
      );
      assert.doesNotMatch(dtsContent, /@repo\/agent-conf/);
    }

    const cycle = findCircularImportCycle(
      program,
      collectTypeScriptFiles(SRC_ROOT),
    );
    assert.equal(
      cycle,
      undefined,
      `Circular import cycle detected under packages/cli/src/: ${cycle?.join(" -> ") ?? ""}`,
    );
  });

  it("documents SOLID & Clean Code modularity, interfaces/, const/*.const.ts, and errors/*.error.ts isolation in root docs/conventions.md (R26, R30, R31)", () => {
    const conventionsPath = path.join(REPO_ROOT, "docs/conventions.md");
    const content = fs.readFileSync(conventionsPath, "utf8");

    assert.match(content, /^## SOLID & Clean Code Modularity/m);
    assert.match(content, /Single Responsibility/i);
    assert.match(content, /Open\/Closed/i);
    assert.match(content, /Dependency Inversion/i);
    assert.match(content, /interfaces\//);
    assert.match(content, /\*\.interface\.ts/);
    assert.match(content, /const\//);
    assert.match(content, /\*\.const\.ts/);
    assert.match(content, /const\/index\.ts/);
    assert.match(content, /errors\//);
    assert.match(content, /errors\/\*\.error\.ts/);
    assert.match(content, /errors\/index\.ts/);
    assert.match(content, /200/);
    assert.match(content, /250/);
    assert.match(content, /\b8\b/);
    assert.match(content, /^## Language and Communication/m);
    assert.match(content, /^## Naming Conventions/m);
    assert.match(content, /^## Tests/m);
    assert.match(content, /^## Error Handling/m);
    assert.doesNotMatch(content, /\{\{[A-Z0-9_]+\}\}/);
    assert.doesNotMatch(content, /TODO\(agent-conf\)/);
  });

  it("enforces Map-backed per-platform Strategy registry, direct leaf SDD_AGENTS import, and planner delegation without circular imports (R27, R28, R29, R30)", () => {
    assert.equal(olcinaApi.PLATFORM_STRATEGIES instanceof Map, true);
    assert.equal(olcinaApi.PLATFORM_STRATEGIES.size, 9);
    assert.equal(
      olcinaApi.PLATFORM_STRATEGIES.get("claude"),
      olcinaApi.getPlatformStrategy("claude"),
    );

    const platformsIface = fs.readFileSync(
      path.join(INTERFACES_DIR, "platforms.interface.ts"),
      "utf8",
    );
    assert.match(platformsIface, /export interface PlatformContentContext\b/);
    assert.match(platformsIface, /export interface PlatformPreparedContent\b/);
    assert.match(platformsIface, /export interface PlatformAuxiliaryContext\b/);
    assert.match(
      platformsIface,
      /export interface PlatformAuxiliaryFilePlan\b/,
    );
    assert.match(platformsIface, /export interface PlatformStrategy\b/);
    assert.match(platformsIface, /\bmergeContent\b/);
    assert.match(platformsIface, /\binspectAuxiliaryFiles\b/);
    assert.match(
      platformsIface,
      /export type PlatformInstallStrategyRegistry\s*=\s*ReadonlyMap<\s*AgentPlatform,\s*PlatformStrategy\s*>/,
    );

    const mergeFiles = collectTypeScriptFiles(
      path.join(SRC_ROOT, "core/merge"),
    );
    for (const filePath of mergeFiles) {
      const sourceFile = getSourceFile(program, filePath);
      for (const specifier of getRelativeModuleSpecifiers(sourceFile)) {
        assert.doesNotMatch(
          specifier,
          /(?:const\/index\.js|core\/platforms)/,
          `Merge module "${toPosixRel(filePath)}" must not import "${specifier}".`,
        );
      }
    }

    const platformsFiles = collectTypeScriptFiles(
      path.join(SRC_ROOT, "core/platforms"),
    );
    assert.equal(platformsFiles.length, 12);
    for (const filePath of platformsFiles) {
      const sourceFile = getSourceFile(program, filePath);
      for (const specifier of getRelativeModuleSpecifiers(sourceFile)) {
        assert.doesNotMatch(
          specifier,
          /(?:constants\.js|const\/index\.js|const\/platform-[^/]+\.js)$/,
          `Platform module "${toPosixRel(filePath)}" must not import "${specifier}" to avoid circular dependencies.`,
        );
      }
    }

    const sharedRaw = fs.readFileSync(
      path.join(SRC_ROOT, "core/platforms/shared.ts"),
      "utf8",
    );
    assert.match(sharedRaw, /from "\.\.\/\.\.\/const\/sdd-agents\.const\.js"/);

    const registryRaw = fs.readFileSync(
      path.join(SRC_ROOT, "core/platforms/registry.ts"),
      "utf8",
    );
    assert.match(registryRaw, /new Map<AgentPlatform,\s*PlatformStrategy>/);

    const plannerRaw = fs.readFileSync(
      path.join(SRC_ROOT, "core/planner.ts"),
      "utf8",
    );
    assert.match(plannerRaw, /getPlatformStrategy/);
    assert.match(plannerRaw, /prepareMarkdownContent/);
    assert.doesNotMatch(plannerRaw, /\bPLATFORM_TEMPLATE_FILES\b/);
    assert.doesNotMatch(plannerRaw, /\bisMarkdown\b/);
    assert.doesNotMatch(plannerRaw, /\.endsWith\("\.md"\)/);
    assert.doesNotMatch(plannerRaw, /\.endsWith\("\.mdc"\)/);
  });
});
