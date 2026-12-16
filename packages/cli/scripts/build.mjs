import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL, URL } from "node:url";

const require = createRequire(import.meta.url);

const PACKAGE_ROOT = path.resolve(
  fileURLToPath(new URL("..", import.meta.url)),
);
const DIST_DIR = path.join(PACKAGE_ROOT, "dist");
const TEMPLATES_OUT_DIR = path.join(DIST_DIR, "templates");
const VENDOR_AGENT_CONF_DIR = path.join(DIST_DIR, "vendor", "agent-conf");

const TEMPLATE_FILES = [
  "AGENTS.md",
  "CLAUDE.md",
  "GEMINI.md",
  "CHECKPOINTS.md",
  "feature_list.json",
  "specs/README.md",
];

const TEMPLATE_DIRS = [
  "docs",
  "progress",
  "agents",
  "claude",
  "codex",
  "gemini",
  "opencode",
  "dsh",
  "junie",
  "cursor",
  "github",
];

const AGENT_CONF_SPECIFIER_PATTERN =
  /(["'])@repo\/agent-conf(?:\/([^"']*))?\1/g;

function copyDirRecursive(sourceDir, targetDir) {
  fs.mkdirSync(targetDir, { recursive: true });
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    const srcPath = path.join(sourceDir, entry.name);
    const destPath = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function collectFiles(rootDir, predicate) {
  const results = [];
  if (!fs.existsSync(rootDir)) {
    return results;
  }

  function walk(currentDir) {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (
          fullPath === VENDOR_AGENT_CONF_DIR ||
          fullPath === TEMPLATES_OUT_DIR
        ) {
          continue;
        }
        walk(fullPath);
      } else if (entry.isFile() && predicate(fullPath)) {
        results.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return results;
}

function toRelativePosixImport(fromFile, toFile) {
  const rel = path
    .relative(path.dirname(fromFile), toFile)
    .split(path.sep)
    .join("/");
  return rel.startsWith(".") ? rel : `./${rel}`;
}

function rewriteAgentConfSpecifiers(vendorEntryFile) {
  const jsFiles = collectFiles(DIST_DIR, (file) => file.endsWith(".js"));
  for (const jsFile of jsFiles) {
    const original = fs.readFileSync(jsFile, "utf8");
    AGENT_CONF_SPECIFIER_PATTERN.lastIndex = 0;
    if (!AGENT_CONF_SPECIFIER_PATTERN.test(original)) {
      continue;
    }

    AGENT_CONF_SPECIFIER_PATTERN.lastIndex = 0;
    const rewritten = original.replace(
      AGENT_CONF_SPECIFIER_PATTERN,
      (fullMatch, quote, subpath) => {
        if (subpath !== undefined && subpath.length > 0) {
          const target = path.join(VENDOR_AGENT_CONF_DIR, subpath);
          return `${quote}${toRelativePosixImport(jsFile, target)}${quote}`;
        }
        return `${quote}${toRelativePosixImport(jsFile, vendorEntryFile)}${quote}`;
      },
    );
    fs.writeFileSync(jsFile, rewritten, "utf8");
  }

  const builtCodeFiles = collectFiles(
    DIST_DIR,
    (file) => file.endsWith(".js") || file.endsWith(".d.ts"),
  );
  for (const filePath of builtCodeFiles) {
    const content = fs.readFileSync(filePath, "utf8");
    AGENT_CONF_SPECIFIER_PATTERN.lastIndex = 0;
    if (AGENT_CONF_SPECIFIER_PATTERN.test(content)) {
      throw new Error(
        `Build error: unresolved "@repo/agent-conf" specifier remains in "${path.relative(PACKAGE_ROOT, filePath)}".`,
      );
    }
  }
}

async function main() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });

  const tscBin = path.join(
    path.dirname(require.resolve("typescript/package.json")),
    "bin/tsc",
  );
  execFileSync(process.execPath, [tscBin, "-p", "tsconfig.build.json"], {
    cwd: PACKAGE_ROOT,
    stdio: "inherit",
  });

  const agentConfEntry = require.resolve("@repo/agent-conf");
  const agentConfDist = path.dirname(agentConfEntry);
  const agentConfRoot = path.resolve(agentConfDist, "..");

  if (!fs.existsSync(agentConfEntry)) {
    throw new Error(
      `Expected compiled "@repo/agent-conf" entry at "${agentConfEntry}". Build "@repo/agent-conf" first.`,
    );
  }

  for (const relFile of TEMPLATE_FILES) {
    const srcFile = path.join(agentConfRoot, relFile);
    const destFile = path.join(TEMPLATES_OUT_DIR, relFile);
    if (!fs.existsSync(srcFile)) {
      throw new Error(`Missing canonical template file: "${srcFile}"`);
    }
    fs.mkdirSync(path.dirname(destFile), { recursive: true });
    fs.copyFileSync(srcFile, destFile);
  }

  for (const relDir of TEMPLATE_DIRS) {
    const srcDir = path.join(agentConfRoot, relDir);
    const destDir = path.join(TEMPLATES_OUT_DIR, relDir);
    if (!fs.existsSync(srcDir)) {
      throw new Error(`Missing canonical template directory: "${srcDir}"`);
    }
    copyDirRecursive(srcDir, destDir);
  }

  copyDirRecursive(agentConfDist, VENDOR_AGENT_CONF_DIR);

  const vendoredEntry = path.join(VENDOR_AGENT_CONF_DIR, "index.js");
  rewriteAgentConfSpecifiers(vendoredEntry);

  const cliEntry = path.join(DIST_DIR, "cli.js");
  if (!fs.existsSync(cliEntry)) {
    throw new Error(`Expected built CLI entry at "${cliEntry}".`);
  }
  fs.chmodSync(cliEntry, 0o755);

  const vendoredModule = await import(pathToFileURL(vendoredEntry).href);
  if (typeof vendoredModule.assertValidHarness !== "function") {
    throw new Error(
      `Vendored "@repo/agent-conf" entry "${vendoredEntry}" does not export assertValidHarness.`,
    );
  }

  const summary = vendoredModule.assertValidHarness({
    rootDir: TEMPLATES_OUT_DIR,
    mode: "template",
  });

  process.stdout.write(
    `Built @carlos-olcina/ia: bundled ${String(summary.checkedFiles)} template files across ${String(summary.checkedPlatforms.length)} platforms.\n`,
  );
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
