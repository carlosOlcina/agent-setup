import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { describe, it } from "node:test";
import type { HarnessOperationResult, ValidationResult } from "@carlos-olcina/ia";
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

function runNpmPack(packDir: string, cwd: string): SpawnSyncReturns<string> {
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
  const npmCliJs = npmCliCandidates.find((candidate) =>
    fs.existsSync(candidate),
  );
  if (npmCliJs !== undefined) {
    return spawnSync(
      process.execPath,
      [npmCliJs, "pack", "--pack-destination", packDir],
      { cwd, encoding: "utf8" },
    );
  }
  return spawnSync("npm", ["pack", "--pack-destination", packDir], {
    cwd,
    encoding: "utf8",
  });
}

describe("standalone npm pack tarball execution outside the monorepo", () => {
  it("packs @carlos-olcina/ia and executes both CLI binaries and programmatic API outside the monorepo with exclusively @clack/prompts and picocolors (R1, R2, R16)", () => {
    const packDir = createTempDir("olcina-npm-pack-");
    const isolatedDir = createTempDir("olcina-standalone-host-");
    const targetRepoCli = createTempDir("olcina-standalone-repo-cli-");
    const targetRepoApi = createTempDir("olcina-standalone-repo-api-");

    try {
      const packProc = runNpmPack(packDir, CLI_PACKAGE_ROOT);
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
        "carlos-olcina-ia-0.1.0.tgz",
        "Expected scoped tarball carlos-olcina-ia-0.1.0.tgz produced by npm pack",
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
      assert.equal(packedPkg.version, "0.1.0");
      assert.equal(packedPkg.private, false);
      assert.equal(packedPkg.publishConfig?.access, "public");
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

      const binOlcinaIa = path.resolve(
        unpackedPkgDir,
        packedPkg.bin?.["olcina-ia"] ?? "",
      );
      const binOlcina = path.resolve(
        unpackedPkgDir,
        packedPkg.bin?.olcina ?? "",
      );
      assert.equal(fs.existsSync(binOlcinaIa), true);
      assert.equal(fs.existsSync(binOlcina), true);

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

      // Run primary olcina-ia binary outside monorepo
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

      // Run secondary olcina alias binary outside monorepo
      const addProc = spawnSync(
        process.execPath,
        [
          binOlcina,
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
        [binOlcina, "validate", "--root", targetRepoCli, "--json"],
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

      // Execute standalone programmatic ESM API imported from "@carlos-olcina/ia" inside isolatedDir
      const apiRunnerScript = [
        'import { initHarness, validateProjectHarness } from "@carlos-olcina/ia";',
        `const res = await initHarness({ rootDir: ${JSON.stringify(targetRepoApi)}, platforms: ["agents", "opencode", "dsh"] });`,
        `const val = validateProjectHarness({ rootDir: ${JSON.stringify(targetRepoApi)} });`,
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
    } finally {
      removeTempDir(packDir);
      removeTempDir(isolatedDir);
      removeTempDir(targetRepoCli);
      removeTempDir(targetRepoApi);
    }
  });
});
