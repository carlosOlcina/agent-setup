import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { describe, it } from "node:test";
import type {
  HarnessOperationResult,
  ValidationResult,
} from "@carlos-olcina/ia";
import {
  CLI_PACKAGE_ROOT,
  createTempDir,
  removeTempDir,
  writeFixtureFile,
} from "./helpers.ts";

const rootRequire = createRequire(path.join(CLI_PACKAGE_ROOT, "package.json"));

function copyDirSync(sourceDir: string, targetDir: string): void {
  fs.mkdirSync(targetDir, { recursive: true });
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    const srcPath = path.join(sourceDir, entry.name);
    const destPath = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function resolvePackageRoot(pkgName: string, fromDir: string): string {
  const pkgRequire = createRequire(path.join(fromDir, "package.json"));
  const resolvedEntry = pkgRequire.resolve(pkgName);
  let cursor = path.dirname(resolvedEntry);
  while (cursor !== path.dirname(cursor)) {
    const candidatePkg = path.join(cursor, "package.json");
    if (fs.existsSync(candidatePkg)) {
      const parsed = JSON.parse(fs.readFileSync(candidatePkg, "utf8")) as {
        name?: string;
      };
      if (parsed.name === pkgName) {
        return cursor;
      }
    }
    cursor = path.dirname(cursor);
  }
  throw new Error(`Unable to resolve package root for "${pkgName}".`);
}

function installRuntimeDependencyClosure(
  rootPackages: readonly string[],
  sourceContextDir: string,
  targetNodeModulesDir: string,
): void {
  const queue: { readonly name: string; readonly fromDir: string }[] =
    rootPackages.map((name) => ({ name, fromDir: sourceContextDir }));
  const visited = new Set<string>();

  while (queue.length > 0) {
    const next = queue.shift();
    if (next === undefined || visited.has(next.name)) {
      continue;
    }
    visited.add(next.name);

    const pkgRoot = resolvePackageRoot(next.name, next.fromDir);
    const destDir = path.join(targetNodeModulesDir, ...next.name.split("/"));
    copyDirSync(pkgRoot, destDir);

    const pkgJson = JSON.parse(
      fs.readFileSync(path.join(pkgRoot, "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };

    for (const depName of Object.keys(pkgJson.dependencies ?? {})) {
      if (!visited.has(depName)) {
        queue.push({ name: depName, fromDir: pkgRoot });
      }
    }
  }
}

function resolveNpmCliJs(): string | undefined {
  const npmCliCandidates = [
    path.join(
      path.dirname(process.execPath),
      "node_modules/npm/bin/npm-cli.js",
    ),
    path.resolve(
      path.dirname(process.execPath),
      "../lib/node_modules/npm/bin/npm-cli.js",
    ),
  ];
  return npmCliCandidates.find((candidate) => fs.existsSync(candidate));
}

function dirContainsCliBinary(
  dirPath: string,
  candidateNames: readonly string[],
): boolean {
  if (dirPath.length === 0 || !fs.existsSync(dirPath)) {
    return false;
  }
  const exts =
    process.platform === "win32" ? ["", ".cmd", ".ps1", ".bat", ".exe"] : [""];
  return candidateNames.some((name) =>
    exts.some((ext) => fs.existsSync(path.join(dirPath, `${name}${ext}`))),
  );
}

function buildIsolatedNpmEnv(
  isolatedDir: string,
  removedAlias: string,
): { readonly env: NodeJS.ProcessEnv; readonly pathValue: string } {
  const npmCacheDir = path.join(isolatedDir, ".npm-cache");
  const npmPrefixDir = path.join(isolatedDir, ".npm-prefix");
  const npmUserConfigPath = path.join(isolatedDir, ".npmrc");
  const npmGlobalConfigPath = path.join(isolatedDir, ".global-npmrc");
  fs.mkdirSync(npmCacheDir, { recursive: true });
  fs.mkdirSync(npmPrefixDir, { recursive: true });
  fs.writeFileSync(npmUserConfigPath, "", "utf8");
  fs.writeFileSync(npmGlobalConfigPath, "", "utf8");

  const pathEntries = Object.entries(process.env);
  const pathKey =
    pathEntries.find(([key]) => key.toLowerCase() === "path")?.[0] ?? "PATH";
  const rawPath =
    pathEntries.find(([key]) => key.toLowerCase() === "path")?.[1] ?? "";
  const globalPrefixRaw =
    pathEntries.find(
      ([key]) => key.toLowerCase() === "npm_config_prefix",
    )?.[1] ?? "";
  const blockedDirs = new Set<string>();
  if (globalPrefixRaw.length > 0) {
    blockedDirs.add(path.resolve(globalPrefixRaw).toLowerCase());
    blockedDirs.add(path.resolve(globalPrefixRaw, "bin").toLowerCase());
  }
  if (process.platform === "win32" && process.env.APPDATA !== undefined) {
    blockedDirs.add(path.resolve(process.env.APPDATA, "npm").toLowerCase());
  }

  const cliNames = ["olcina-ia", removedAlias];
  const filteredPathParts = rawPath
    .split(path.delimiter)
    .map((part) => part.trim())
    .filter((part) => {
      if (part.length === 0) {
        return false;
      }
      const normalized = path.resolve(part).toLowerCase();
      if (blockedDirs.has(normalized)) {
        return false;
      }
      return !dirContainsCliBinary(part, cliNames);
    });

  const nodeBinDir = path.dirname(process.execPath);
  const nodeBinNormalized = path.resolve(nodeBinDir).toLowerCase();
  if (
    !filteredPathParts.some(
      (part) => path.resolve(part).toLowerCase() === nodeBinNormalized,
    ) &&
    !dirContainsCliBinary(nodeBinDir, cliNames)
  ) {
    filteredPathParts.unshift(nodeBinDir);
  }

  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of pathEntries) {
    const lower = key.toLowerCase();
    if (lower === "path" || lower.startsWith("npm_config_")) {
      continue;
    }
    env[key] = value;
  }

  const pathValue = filteredPathParts.join(path.delimiter);
  env[pathKey] = pathValue;
  env.npm_config_cache = npmCacheDir;
  env.npm_config_prefix = npmPrefixDir;
  env.npm_config_userconfig = npmUserConfigPath;
  env.npm_config_globalconfig = npmGlobalConfigPath;
  env.npm_config_offline = "true";
  env.npm_config_update_notifier = "false";

  return { env, pathValue };
}

function createLocalBinShims(
  dotBinDir: string,
  unpackedPkgDir: string,
  binMap: Record<string, string>,
): void {
  fs.mkdirSync(dotBinDir, { recursive: true });
  const unpackedPrefix = `${path.resolve(unpackedPkgDir)}${path.sep}`;
  for (const [binName, relTarget] of Object.entries(binMap)) {
    const targetAbs = path.resolve(unpackedPkgDir, relTarget);
    assert.ok(
      targetAbs.startsWith(unpackedPrefix),
      `Bin target "${relTarget}" escapes unpacked package directory.`,
    );
    if (process.platform === "win32") {
      const shimPath = path.join(dotBinDir, `${binName}.cmd`);
      fs.writeFileSync(
        shimPath,
        `@ECHO off\r\n"${process.execPath}" "${targetAbs}" %*\r\n`,
        "utf8",
      );
    } else {
      fs.chmodSync(targetAbs, 0o755);
      const shimPath = path.join(dotBinDir, binName);
      fs.symlinkSync(targetAbs, shimPath);
    }
  }
}

function runNpmCommand(
  args: readonly string[],
  cwd: string,
  env?: NodeJS.ProcessEnv,
): SpawnSyncReturns<string> {
  const npmCliJs = resolveNpmCliJs();
  const options = { cwd, encoding: "utf8" as const, env };
  if (npmCliJs !== undefined) {
    return spawnSync(process.execPath, [npmCliJs, ...args], options);
  }
  return spawnSync("npm", [...args], options);
}

describe("standalone npm pack tarball execution outside the monorepo", () => {
  it("packs @carlos-olcina/ia with single olcina-ia binary and executes CLI, offline npx, and programmatic API outside the monorepo (R1, R3, R13, R14, R15)", () => {
    const packDir = createTempDir("olcina-npm-pack-");
    const isolatedDir = createTempDir("olcina-standalone-host-");
    const targetRepoCli = createTempDir("olcina-standalone-repo-cli-");
    const targetRepoApi = createTempDir("olcina-standalone-repo-api-");

    try {
      const packProc = runNpmCommand(
        ["pack", "--pack-destination", packDir],
        CLI_PACKAGE_ROOT,
      );
      assert.equal(
        packProc.status,
        0,
        `npm pack failed: ${packProc.stdout}\n${packProc.stderr}`,
      );

      const tgzName = fs
        .readdirSync(packDir)
        .find((entry) => entry.endsWith(".tgz"));
      assert.equal(
        tgzName,
        "carlos-olcina-ia-0.2.1.tgz",
        "Expected scoped tarball carlos-olcina-ia-0.2.1.tgz produced by npm pack",
      );

      const isolatedNodeModules = path.join(isolatedDir, "node_modules");
      const unpackedPkgDir = path.join(
        isolatedNodeModules,
        "@carlos-olcina",
        "ia",
      );
      fs.mkdirSync(unpackedPkgDir, { recursive: true });

      const tarProc = spawnSync(
        "tar",
        [
          "-xzf",
          path.join(packDir, tgzName),
          "--strip-components=1",
          "-C",
          unpackedPkgDir,
        ],
        { encoding: "utf8" },
      );
      assert.equal(
        tarProc.status,
        0,
        `tar extraction failed: ${tarProc.stdout}\n${tarProc.stderr}`,
      );

      const packedPkg = JSON.parse(
        fs.readFileSync(path.join(unpackedPkgDir, "package.json"), "utf8"),
      ) as {
        name?: string;
        version?: string;
        private?: boolean;
        publishConfig?: { access?: string };
        bin?: Record<string, string>;
        dependencies?: Record<string, string>;
      };

      assert.equal(packedPkg.name, "@carlos-olcina/ia");
      assert.equal(packedPkg.version, "0.2.1");
      assert.equal(packedPkg.private, false);
      assert.equal(packedPkg.publishConfig?.access, "public");
      const packedReadme = fs.readFileSync(
        path.join(unpackedPkgDir, "README.md"),
        "utf8",
      );
      assert.match(packedReadme, /^## For coding agents$/m);
      assert.ok(packedReadme.includes("https://ia.carlosolcina.dev/docs/mcp"));
      assert.deepEqual(Object.keys(packedPkg.dependencies ?? {}).sort(), [
        "@clack/prompts",
        "picocolors",
      ]);

      // Install ONLY the two declared runtime dependencies and their transitive closure
      assert.ok(rootRequire.resolve("@clack/prompts"));
      assert.ok(rootRequire.resolve("picocolors"));
      installRuntimeDependencyClosure(
        ["@clack/prompts", "picocolors"],
        CLI_PACKAGE_ROOT,
        isolatedNodeModules,
      );

      assert.equal(
        fs.existsSync(path.join(isolatedNodeModules, "@repo")),
        false,
        "Standalone node_modules must never contain @repo/*",
      );

      const removedAlias = `${"olc"}${"ina"}`;
      assert.deepEqual(packedPkg.bin, {
        "olcina-ia": "./dist/cli.js",
      });
      assert.equal(Object.hasOwn(packedPkg.bin, removedAlias), false);

      const binOlcinaIa = path.resolve(
        unpackedPkgDir,
        packedPkg.bin["olcina-ia"],
      );
      assert.equal(fs.existsSync(binOlcinaIa), true);

      writeFixtureFile(
        targetRepoCli,
        "package.json",
        JSON.stringify({
          name: "external-consumer-app",
          description: "External repository outside monorepo",
          scripts: {
            lint: "eslint .",
            typecheck: "tsc --noEmit",
            test: "node --test",
            build: "tsc",
          },
          devDependencies: { typescript: "^5.8.0" },
        }),
      );

      // Run single olcina-ia binary outside monorepo
      const initProc = spawnSync(
        process.execPath,
        [
          binOlcinaIa,
          "init",
          "--yes",
          "--root",
          targetRepoCli,
          "--platforms",
          "claude,cursor",
          "--json",
        ],
        { cwd: isolatedDir, encoding: "utf8" },
      );
      assert.equal(
        initProc.status,
        0,
        `Standalone init failed: ${initProc.stdout}\n${initProc.stderr}`,
      );
      const initParsed = JSON.parse(initProc.stdout) as HarnessOperationResult;
      assert.equal(initParsed.validation?.valid, true);

      const addProc = spawnSync(
        process.execPath,
        [
          binOlcinaIa,
          "add",
          "--yes",
          "--root",
          targetRepoCli,
          "--platforms",
          "github",
          "--json",
        ],
        { cwd: isolatedDir, encoding: "utf8" },
      );
      assert.equal(
        addProc.status,
        0,
        `Standalone add failed: ${addProc.stdout}\n${addProc.stderr}`,
      );
      const addParsed = JSON.parse(addProc.stdout) as HarnessOperationResult;
      assert.equal(addParsed.validation?.valid, true);

      const validateProc = spawnSync(
        process.execPath,
        [binOlcinaIa, "validate", "--root", targetRepoCli, "--json"],
        { cwd: isolatedDir, encoding: "utf8" },
      );
      assert.equal(validateProc.status, 0);
      const validateParsed = JSON.parse(
        validateProc.stdout,
      ) as ValidationResult;
      assert.equal(validateParsed.valid, true);
      assert.deepEqual(validateParsed.summary.checkedPlatforms, [
        "claude",
        "cursor",
        "github",
      ]);

      // Verify offline npx / npm exec single-binary resolution by package name in an isolated environment
      writeFixtureFile(
        isolatedDir,
        "package.json",
        JSON.stringify({
          name: "isolated-npx-host",
          private: true,
        }),
      );
      const { env: isolatedNpmEnv, pathValue: isolatedPath } =
        buildIsolatedNpmEnv(isolatedDir, removedAlias);
      for (const dir of isolatedPath.split(path.delimiter)) {
        assert.equal(
          dirContainsCliBinary(dir, ["olcina-ia", removedAlias]),
          false,
          `Isolated PATH must not expose external olcina-ia or removed alias binary in "${dir}".`,
        );
      }

      const dotBinDir = path.join(isolatedNodeModules, ".bin");
      assert.equal(fs.existsSync(dotBinDir), false);
      const unlinkedNpxProc = runNpmCommand(
        [
          "exec",
          "--offline",
          "--no",
          "--",
          "@carlos-olcina/ia",
          "validate",
          "--root",
          targetRepoCli,
          "--json",
        ],
        isolatedDir,
        isolatedNpmEnv,
      );
      assert.notEqual(
        unlinkedNpxProc.status,
        0,
        "Offline npm exec without local .bin shim must not leak to a global or monorepo binary.",
      );

      createLocalBinShims(dotBinDir, unpackedPkgDir, packedPkg.bin);
      assert.equal(fs.existsSync(dotBinDir), true);
      const binEntries = fs.readdirSync(dotBinDir);
      const expectedShimName =
        process.platform === "win32" ? "olcina-ia.cmd" : "olcina-ia";
      assert.ok(
        binEntries.includes(expectedShimName),
        `Expected local shim "${expectedShimName}" in node_modules/.bin (found: ${binEntries.join(", ")}).`,
      );
      const expectedShimPath = path.join(dotBinDir, expectedShimName);
      if (process.platform === "win32") {
        const shimContent = fs.readFileSync(expectedShimPath, "utf8");
        assert.ok(
          shimContent.includes(binOlcinaIa),
          `Expected "${expectedShimName}" to point strictly to "${binOlcinaIa}".`,
        );
        assert.equal(
          shimContent.includes(CLI_PACKAGE_ROOT),
          false,
          `Local shim "${expectedShimName}" must not reference the monorepo.`,
        );
      } else {
        assert.equal(
          fs.realpathSync(expectedShimPath),
          fs.realpathSync(binOlcinaIa),
        );
      }
      const removedAliasShimPattern = new RegExp(
        `^${removedAlias}(?:\\.|$)`,
        "i",
      );
      assert.equal(
        binEntries.some((entry) => removedAliasShimPattern.test(entry)),
        false,
        `Unexpected removed binary shim found in node_modules/.bin: ${binEntries.join(", ")}`,
      );

      const npxProc = runNpmCommand(
        [
          "exec",
          "--offline",
          "--no",
          "--",
          "@carlos-olcina/ia",
          "validate",
          "--root",
          targetRepoCli,
          "--json",
        ],
        isolatedDir,
        isolatedNpmEnv,
      );
      assert.equal(
        npxProc.status,
        0,
        `Offline npm exec failed: ${npxProc.stdout}\n${npxProc.stderr}`,
      );
      const npxParsed = JSON.parse(npxProc.stdout) as ValidationResult;
      assert.equal(npxParsed.valid, true);
      assert.deepEqual(npxParsed.summary.checkedPlatforms, [
        "claude",
        "cursor",
        "github",
      ]);

      // Execute standalone programmatic ESM API imported from "@carlos-olcina/ia" inside isolatedDir
      const apiRunnerScript = [
        'import fs from "node:fs";',
        'import path from "node:path";',
        'import { initHarness, validateProjectHarness } from "@carlos-olcina/ia";',
        `const rootDir = ${JSON.stringify(targetRepoApi)};`,
        'const res = await initHarness({ rootDir, platforms: ["agents", "opencode", "dsh"], outputLanguage: "es" });',
        'const featureListPath = path.join(rootDir, "feature_list.json");',
        'const featureList = JSON.parse(fs.readFileSync(featureListPath, "utf8"));',
        'const writeSpec = (name, file, text) => fs.writeFileSync(path.join(rootDir, "specs", name, file), text, "utf8");',
        'for (const [name, spanish] of [["english", false], ["spanish", true]]) {',
        '  featureList.features.push({ name, title: name, description: "Test", sdd: true, status: "done", acceptance_criteria: ["Test"], ...(spanish ? { sdd_language: "es" } : {}) });',
        '  fs.mkdirSync(path.join(rootDir, "specs", name));',
        '  writeSpec(name, "requirements.md", spanish ? "- **R1:** El sistema DEBERÁ guardar la selección.\\n" : "- **R1:** The system SHALL save output.\\n");',
        '  writeSpec(name, "design.md", spanish ? "# Diseño\\n## Archivos\\n## Contrato\\n## Error\\n## Alternativas\\n- Aplazar el aviso oculta el fallo.\\n" : "# Design\\n## Files\\n## Contracts\\n## Errors\\n## Alternatives\\n- Deferred reports hide failures.\\n");',
        '  writeSpec(name, "tasks.md", spanish ? "# Tareas\\n- [x] T1 Guardar la selección. (R1)\\n" : "# Tasks\\n- [x] T1 Save output. (R1)\\n");',
        "}",
        'fs.writeFileSync(featureListPath, JSON.stringify(featureList), "utf8");',
        "const val = validateProjectHarness({ rootDir });",
        "if (!val.valid) throw new Error(JSON.stringify(val.issues));",
        "process.stdout.write(JSON.stringify({ valid: Boolean(res.validation?.valid && val.valid), platforms: val.summary.checkedPlatforms }));",
      ].join("\n");

      const apiProc = spawnSync(
        process.execPath,
        ["--input-type=module", "-e", apiRunnerScript],
        { cwd: isolatedDir, encoding: "utf8" },
      );
      assert.equal(
        apiProc.status,
        0,
        `Standalone API execution failed: ${apiProc.stdout}\n${apiProc.stderr}`,
      );
      const apiParsed = JSON.parse(apiProc.stdout) as {
        valid: boolean;
        platforms: string[];
      };
      assert.equal(apiParsed.valid, true);
      assert.deepEqual(apiParsed.platforms, ["agents", "opencode", "dsh"]);
      assert.deepEqual(
        JSON.parse(
          fs.readFileSync(path.join(targetRepoApi, "sdd.config.json"), "utf8"),
        ),
        { outputLanguage: "es" },
      );
    } finally {
      removeTempDir(packDir);
      removeTempDir(isolatedDir);
      removeTempDir(targetRepoCli);
      removeTempDir(targetRepoApi);
    }
  });
});
