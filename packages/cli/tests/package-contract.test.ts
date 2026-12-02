import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { AGENT_PLATFORMS, PACKAGE_NAME } from "olcina-ia";
import { AGENT_CONF_ROOT, CLI_PACKAGE_ROOT, REPO_ROOT } from "./helpers.ts";

function collectDistFiles(
  rootDir: string,
  excludeDirs: ReadonlySet<string>,
): string[] {
  const collected: string[] = [];

  function walk(currentDir: string): void {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, entry.name);
      const rel = path.relative(rootDir, fullPath).split(path.sep).join("/");
      if (entry.isDirectory()) {
        if (
          [...excludeDirs].some(
            (prefix) => rel === prefix || rel.startsWith(`${prefix}/`),
          )
        ) {
          continue;
        }
        walk(fullPath);
      } else if (entry.isFile()) {
        collected.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return collected;
}

describe("packages/cli public package contract and workspace boundaries", () => {
  it("declares public npm package metadata with provisional olcina-ia naming, MIT license, and exclusive runtime deps (R1, R2)", () => {
    const cliPkg = JSON.parse(
      fs.readFileSync(path.join(CLI_PACKAGE_ROOT, "package.json"), "utf8"),
    ) as {
      name?: string;
      private?: boolean;
      type?: string;
      license?: string;
      publishConfig?: { access?: string };
      engines?: { node?: string };
      keywords?: string[];
      files?: string[];
      bin?: Record<string, string>;
      exports?: Record<string, { types?: string; default?: string }>;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };

    assert.equal(cliPkg.name, "olcina-ia");
    assert.equal(PACKAGE_NAME, "olcina-ia");
    assert.equal(cliPkg.private, false);
    assert.equal(cliPkg.type, "module");
    assert.equal(cliPkg.license, "MIT");
    assert.equal(cliPkg.publishConfig?.access, "public");
    assert.equal(cliPkg.engines?.node, ">=24");
    assert.ok(Array.isArray(cliPkg.keywords) && cliPkg.keywords.length >= 5);
    assert.deepEqual(cliPkg.files, ["dist", "README.md", "LICENSE"]);
    assert.deepEqual(cliPkg.bin, {
      "olcina-ia": "./dist/cli.js",
      olcina: "./dist/cli.js",
    });
    assert.deepEqual(cliPkg.exports?.["."], {
      types: "./dist/index.d.ts",
      default: "./dist/index.js",
    });

    const depKeys = Object.keys(cliPkg.dependencies ?? {}).sort();
    assert.deepEqual(depKeys, ["@clack/prompts", "picocolors"]);
    for (const versionRange of Object.values(cliPkg.dependencies ?? {})) {
      assert.equal(
        versionRange.startsWith("workspace:"),
        false,
        "Runtime dependencies must not reference workspace:*",
      );
    }

    assert.equal(cliPkg.devDependencies?.["@repo/agent-conf"], "workspace:*");

    const readme = fs.readFileSync(
      path.join(CLI_PACKAGE_ROOT, "README.md"),
      "utf8",
    );
    assert.match(readme, /\bprovisional\b/i);
    assert.match(readme, /\bolcina-ia\b/);
    assert.match(readme, /\bolcina\b/);

    const license = fs.readFileSync(
      path.join(CLI_PACKAGE_ROOT, "LICENSE"),
      "utf8",
    );
    assert.match(license, /MIT License/);
  });

  it("keeps @repo/agent-conf strictly internal, zero-dependency, and read-only (R3)", () => {
    const agentConfPkg = JSON.parse(
      fs.readFileSync(path.join(AGENT_CONF_ROOT, "package.json"), "utf8"),
    ) as {
      name?: string;
      private?: boolean;
      dependencies?: Record<string, string>;
    };

    assert.equal(agentConfPkg.name, "@repo/agent-conf");
    assert.equal(agentConfPkg.private, true);
    assert.equal(agentConfPkg.dependencies, undefined);

    const agentConfCli = fs.readFileSync(
      path.join(AGENT_CONF_ROOT, "src/cli.ts"),
      "utf8",
    );
    assert.match(agentConfCli, /strictly read-only validator/i);
  });

  it("bundles templates and vendored validator into dist/ with zero remaining @repo/agent-conf specifiers (R4)", () => {
    const distDir = path.join(CLI_PACKAGE_ROOT, "dist");
    const templatesDir = path.join(distDir, "templates");
    const vendorEntry = path.join(distDir, "vendor/agent-conf/index.js");
    const cliEntry = path.join(distDir, "cli.js");

    assert.equal(fs.existsSync(templatesDir), true);
    assert.equal(fs.existsSync(vendorEntry), true);
    assert.equal(fs.existsSync(cliEntry), true);

    const cliContent = fs.readFileSync(cliEntry, "utf8");
    assert.match(cliContent, /^#!\/usr\/bin\/env node/);

    for (const platform of AGENT_PLATFORMS) {
      assert.equal(
        fs.existsSync(path.join(templatesDir, platform)),
        true,
        `Missing bundled template dir for platform ${platform}`,
      );
    }
    for (const coreFile of [
      "AGENTS.md",
      "CLAUDE.md",
      "GEMINI.md",
      "CHECKPOINTS.md",
      "feature_list.json",
      "docs/architecture.md",
      "docs/conventions.md",
      "docs/specs.md",
      "docs/verification.md",
      "progress/current.md",
      "progress/history.md",
      "specs/README.md",
    ]) {
      assert.equal(
        fs.existsSync(path.join(templatesDir, coreFile)),
        true,
        `Missing bundled core template file ${coreFile}`,
      );
    }

    const builtFiles = collectDistFiles(
      distDir,
      new Set(["templates", "vendor"]),
    ).filter((file) => file.endsWith(".js") || file.endsWith(".d.ts"));

    assert.ok(builtFiles.length > 0);
    for (const builtFile of builtFiles) {
      const content = fs.readFileSync(builtFile, "utf8");
      assert.doesNotMatch(
        content,
        /@repo\/agent-conf/,
        `Built file ${path.relative(distDir, builtFile)} must not reference @repo/agent-conf`,
      );
    }
  });

  it("documents packages/cli (olcina-ia provisional name) and bundling boundary in English in root docs/architecture.md (R19)", () => {
    const archDoc = fs.readFileSync(
      path.join(REPO_ROOT, "docs/architecture.md"),
      "utf8",
    );
    assert.match(archDoc, /packages\/cli/);
    assert.match(archDoc, /\bolcina-ia\b/);
    assert.match(archDoc, /provisional/i);
    assert.match(archDoc, /dist\/templates\//);
    assert.match(archDoc, /dist\/vendor\/agent-conf\//);
    assert.match(archDoc, /@clack\/prompts/);
    assert.match(archDoc, /picocolors/);
  });
});
