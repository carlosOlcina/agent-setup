import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { AGENT_PLATFORMS, PACKAGE_NAME } from "@carlos-olcina/ia";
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

const REMOVED_ALIAS = `${"olc"}${"ina"}`;
const REMOVED_ALIAS_PATTERN = new RegExp(
  `(?<![a-zA-Z0-9-])${REMOVED_ALIAS}(?![a-zA-Z0-9-])`,
);
const GLOBAL_INSTALL_PATTERN = new RegExp(
  `\\bnpm\\s+(?:install|i)\\s+-g\\b`,
  "i",
);
const REMOVED_ALIAS_BIN_KEY_PATTERN = new RegExp(
  `["']${REMOVED_ALIAS}["']\\s*:|(?<![a-zA-Z0-9_$-])${REMOVED_ALIAS}\\s*:|\\bbin\\??\\.\\s*${REMOVED_ALIAS}(?![a-zA-Z0-9_-])|\\bbin(?:\\?\\.)?\\[\\s*["']${REMOVED_ALIAS}["']\\s*\\]`,
);
const REMOVED_ALIAS_COMMAND_PATTERN = new RegExp(
  `(?<![a-zA-Z0-9-])${REMOVED_ALIAS}\\s+(?:\\[init\\|add\\|validate\\]|init\\b|add\\b|validate\\b)`,
);

describe("packages/cli public package contract and workspace boundaries", () => {
  it("declares public npm package metadata with scoped @carlos-olcina/ia naming, single olcina-ia binary, MIT license, and exclusive runtime deps (R1, R2, R3, R10, R12)", () => {
    const cliPkg = JSON.parse(
      fs.readFileSync(path.join(CLI_PACKAGE_ROOT, "package.json"), "utf8"),
    ) as {
      name?: string;
      version?: string;
      description?: string;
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

    assert.equal(cliPkg.name, "@carlos-olcina/ia");
    assert.equal(PACKAGE_NAME, "@carlos-olcina/ia");
    assert.equal(cliPkg.version, "0.2.1");
    assert.doesNotMatch(cliPkg.description ?? "", /\bprovisional\b/i);
    assert.match(cliPkg.description ?? "", /\bbinary:\s*olcina-ia\b/);
    assert.doesNotMatch(cliPkg.description ?? "", /\bbinaries\b/i);
    assert.doesNotMatch(cliPkg.description ?? "", REMOVED_ALIAS_PATTERN);
    assert.equal(cliPkg.private, false);
    assert.equal(cliPkg.type, "module");
    assert.equal(cliPkg.license, "MIT");
    assert.equal(cliPkg.publishConfig?.access, "public");
    assert.equal(cliPkg.engines?.node, ">=24");
    assert.ok(Array.isArray(cliPkg.keywords) && cliPkg.keywords.length >= 5);
    assert.deepEqual(cliPkg.files, ["dist", "README.md", "LICENSE"]);
    assert.deepEqual(cliPkg.bin, {
      "olcina-ia": "./dist/cli.js",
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

    const tsConfig = JSON.parse(
      fs.readFileSync(path.join(CLI_PACKAGE_ROOT, "tsconfig.json"), "utf8"),
    ) as { compilerOptions?: { paths?: Record<string, string[]> } };
    assert.deepEqual(tsConfig.compilerOptions?.paths?.["@carlos-olcina/ia"], [
      "./src/index.ts",
    ]);
    assert.equal(
      tsConfig.compilerOptions?.paths?.["olcina-ia"],
      undefined,
      "Legacy olcina-ia path alias must be removed from tsconfig.json",
    );

    const buildScript = fs.readFileSync(
      path.join(CLI_PACKAGE_ROOT, "scripts/build.mjs"),
      "utf8",
    );
    assert.match(buildScript, /Built @carlos-olcina\/ia:/);

    const readme = fs.readFileSync(
      path.join(CLI_PACKAGE_ROOT, "README.md"),
      "utf8",
    );
    assert.doesNotMatch(readme, /\bprovisional\b/i);
    assert.match(readme, /@carlos-olcina\/ia/);
    assert.match(readme, /npx @carlos-olcina\/ia init/);
    assert.match(
      readme,
      /npx @carlos-olcina\/ia \[init\|add\|validate\] \[target-dir\] \[options\]/,
    );
    assert.doesNotMatch(readme, GLOBAL_INSTALL_PATTERN);
    assert.doesNotMatch(
      readme,
      /^\s*olcina-ia\s+(?:init|add|validate|\[init\|add\|validate\])/m,
    );
    assert.doesNotMatch(readme, REMOVED_ALIAS_PATTERN);
    assert.match(readme, /from "@carlos-olcina\/ia"/);
    assert.match(readme, /\bsingle\s+`olcina-ia`\s+binary\b/i);
    assert.match(readme, /@repo\/agent-conf/);
    assert.match(readme, /strictly private/i);
    assert.match(readme, /zero-runtime-dependency/i);
    assert.match(readme, /read-only/i);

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

  it("documents packages/cli (@carlos-olcina/ia), single olcina-ia binary, and bundling boundary in English in root docs/architecture.md without stale active references (R11, R17)", () => {
    const archDoc = fs.readFileSync(
      path.join(REPO_ROOT, "docs/architecture.md"),
      "utf8",
    );
    assert.match(archDoc, /packages\/cli/);
    assert.match(archDoc, /@carlos-olcina\/ia/);
    assert.match(archDoc, /npx @carlos-olcina\/ia/);
    assert.match(archDoc, /\bbinary:\s*olcina-ia\b/);
    assert.match(archDoc, /\bsingle\s+`olcina-ia`\s+binary\b/i);
    assert.doesNotMatch(archDoc, REMOVED_ALIAS_PATTERN);
    assert.doesNotMatch(archDoc, GLOBAL_INSTALL_PATTERN);
    assert.doesNotMatch(archDoc, /\bprovisional\b/i);
    assert.match(archDoc, /@repo\/agent-conf/);
    assert.match(archDoc, /private:\s*true/i);
    assert.match(archDoc, /zero-runtime-dependency/i);
    assert.match(archDoc, /read-only/i);
    assert.match(archDoc, /dist\/templates\//);
    assert.match(archDoc, /dist\/vendor\/agent-conf\//);
    assert.match(archDoc, /@clack\/prompts/);
    assert.match(archDoc, /picocolors/);

    const oldPkg = `${"olcina"}-ia`;
    const stalePkgPatterns = [
      new RegExp(`from\\s+["']${oldPkg}["']`),
      new RegExp(`PACKAGE_NAME\\s*=\\s*["']${oldPkg}["']`),
      new RegExp(`Built\\s+${oldPkg}:`),
      new RegExp(`(?:npx|npm\\s+install\\s+-g)\\s+${oldPkg}\\b`),
      new RegExp(`${oldPkg}\\s+(?:init|add)\\s+(?:complete|\\(dry-run\\))`),
      new RegExp(`Expected public export .* from ${oldPkg}`),
      new RegExp(`node_modules["',\\s/]+${oldPkg}`),
      new RegExp(`(?:name|packedPkg\\.name)[^\\n]{0,30}["']${oldPkg}["']`),
    ];
    const provisionalPattern = new RegExp(`\\b${"provi"}sional\\b`, "i");
    const bareScopedCmdPattern = new RegExp(
      `(?<!npx\\s)@carlos-olcina/ia\\s+(?:\\[init\\|add\\|validate\\]|init\\b|add\\b|validate\\b)`,
    );

    assert.match(
      `{"${REMOVED_ALIAS}": "./dist/cli.js"}`,
      REMOVED_ALIAS_BIN_KEY_PATTERN,
    );
    assert.match(
      `{ ${REMOVED_ALIAS}: "./dist/cli.js" }`,
      REMOVED_ALIAS_BIN_KEY_PATTERN,
    );
    assert.match(`cliPkg.bin.${REMOVED_ALIAS}`, REMOVED_ALIAS_BIN_KEY_PATTERN);
    assert.match(`cliPkg.bin?.${REMOVED_ALIAS}`, REMOVED_ALIAS_BIN_KEY_PATTERN);
    assert.match(
      `cliPkg.bin["${REMOVED_ALIAS}"]`,
      REMOVED_ALIAS_BIN_KEY_PATTERN,
    );
    assert.match(
      `cliPkg.bin?.["${REMOVED_ALIAS}"]`,
      REMOVED_ALIAS_BIN_KEY_PATTERN,
    );
    assert.doesNotMatch(
      '{ "olcina-ia": "./dist/cli.js" }',
      REMOVED_ALIAS_BIN_KEY_PATTERN,
    );
    assert.doesNotMatch(
      'cliPkg.bin["olcina-ia"]',
      REMOVED_ALIAS_BIN_KEY_PATTERN,
    );
    assert.doesNotMatch("cliPkg.bin?.olcina-ia", REMOVED_ALIAS_BIN_KEY_PATTERN);
    assert.doesNotMatch(
      "carlos-olcina-ia-0.2.1.tgz",
      REMOVED_ALIAS_BIN_KEY_PATTERN,
    );

    const activeNonTestFiles = [
      path.join(CLI_PACKAGE_ROOT, "package.json"),
      path.join(CLI_PACKAGE_ROOT, "tsconfig.json"),
      path.join(CLI_PACKAGE_ROOT, "scripts/build.mjs"),
      path.join(CLI_PACKAGE_ROOT, "README.md"),
      path.join(REPO_ROOT, "docs/architecture.md"),
      ...collectDistFiles(path.join(CLI_PACKAGE_ROOT, "src"), new Set()),
    ];
    const activeTestFiles = collectDistFiles(
      path.join(CLI_PACKAGE_ROOT, "tests"),
      new Set(),
    );

    for (const filePath of [...activeNonTestFiles, ...activeTestFiles]) {
      const content = fs.readFileSync(filePath, "utf8");
      const rel = path.relative(REPO_ROOT, filePath).split(path.sep).join("/");
      for (const pattern of stalePkgPatterns) {
        assert.doesNotMatch(
          content,
          pattern,
          `Stale package-name reference (${pattern.source}) found in ${rel}`,
        );
      }
      if (!activeTestFiles.includes(filePath)) {
        assert.doesNotMatch(
          content,
          provisionalPattern,
          `Stale provisional wording found in ${rel}`,
        );
        assert.doesNotMatch(
          content,
          bareScopedCmdPattern,
          `Bare scoped command found in ${rel}`,
        );
        assert.doesNotMatch(
          content,
          REMOVED_ALIAS_PATTERN,
          `Stale removed binary alias reference found in ${rel}`,
        );
        assert.doesNotMatch(
          content,
          GLOBAL_INSTALL_PATTERN,
          `Stale global install instruction found in ${rel}`,
        );
      } else {
        assert.doesNotMatch(
          content,
          REMOVED_ALIAS_BIN_KEY_PATTERN,
          `Stale removed binary key mapping found in ${rel}`,
        );
        assert.doesNotMatch(
          content,
          REMOVED_ALIAS_COMMAND_PATTERN,
          `Stale removed binary command invocation found in ${rel}`,
        );
      }
    }
  });
});
