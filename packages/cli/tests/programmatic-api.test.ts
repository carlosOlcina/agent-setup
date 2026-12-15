import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  ADAPTER_PLACEHOLDER_KEYS,
  addPlatforms,
  AGENT_PLATFORMS,
  buildDefaultAdapterValues,
  CLI_BIN_NAMES,
  CliCancelledError,
  CliUsageError,
  ConfigConflictError,
  type ConfigConflictItem,
  type ConfigConflictKind,
  createPlatformStrategyRegistry,
  detectProjectContext,
  extractManagedBlocks,
  formatCliValidationReport,
  getPlatformStrategy,
  HarnessValidationError,
  initHarness,
  PACKAGE_NAME,
  PACKAGE_VERSION,
  planHarnessInstallation,
  PLATFORM_ENTRY_FILES,
  PLATFORM_METADATA,
  PLATFORM_STRATEGIES,
  type PlatformAuxiliaryContext,
  type PlatformAuxiliaryFilePlan,
  type PlatformContentContext,
  type PlatformInstallStrategyRegistry,
  type PlatformPreparedContent,
  type PlatformStrategy,
  type PlatformTemplateEntry,
  preserveManagedBlocks,
  renderTemplateString,
  runCli,
  SDD_AGENTS,
  TemplateResolutionError,
  validateProjectHarness,
  validateVerificationCommand,
} from "@carlos-olcina/ia";
import { CLI_PACKAGE_ROOT, createTempDir, removeTempDir } from "./helpers.ts";

function collectDtsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "vendor" || entry.name === "templates") {
        continue;
      }
      results.push(...collectDtsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".d.ts")) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("typed programmatic API and emitted .d.ts isolation", () => {
  it("exports all documented constants, functions, and error classes (R18)", async () => {
    assert.equal(PACKAGE_NAME, "@carlos-olcina/ia");
    assert.match(PACKAGE_VERSION, /^\d+\.\d+\.\d+/);
    assert.deepEqual(CLI_BIN_NAMES, ["olcina-ia", "olcina"]);
    assert.equal(AGENT_PLATFORMS.length, 9);
    assert.equal(SDD_AGENTS.length, 5);
    assert.equal(PLATFORM_ENTRY_FILES.claude, "CLAUDE.md");
    assert.equal(PLATFORM_ENTRY_FILES.gemini, "GEMINI.md");
    assert.equal(ADAPTER_PLACEHOLDER_KEYS.length, 30);
    assert.equal(Object.keys(PLATFORM_METADATA).length, 9);
    const strategyRegistry: PlatformInstallStrategyRegistry =
      PLATFORM_STRATEGIES;
    assert.equal(strategyRegistry instanceof Map, true);
    assert.equal(createPlatformStrategyRegistry().size, 9);
    const claudeStrategy: PlatformStrategy = getPlatformStrategy("claude");
    const claudeEntries: readonly PlatformTemplateEntry[] =
      claudeStrategy.getTemplateEntries();
    const firstClaudeEntry = claudeEntries[0];
    assert.ok(firstClaudeEntry !== undefined);
    const previewContext: PlatformContentContext = {
      entry: firstClaudeEntry,
      templateContent: "# CLAUDE.md\n",
      action: "create",
    };
    assert.equal(
      claudeStrategy.prepareContent(previewContext).preservesManagedBlocks,
      false,
    );
    const mergedPreview: PlatformPreparedContent = claudeStrategy.mergeContent({
      ...previewContext,
      action: "merge",
      existingContent: "@AGENTS.md\n\nCustom claude note\n",
    });
    assert.match(mergedPreview.content, /^@AGENTS\.md/);
    assert.match(mergedPreview.content, /# CLAUDE\.md/);
    assert.match(mergedPreview.content, /Custom claude note/);
    const auxCtx: PlatformAuxiliaryContext = {
      rootDir: process.cwd(),
      conflictPolicy: "skip",
    };
    const auxFiles: readonly PlatformAuxiliaryFilePlan[] =
      claudeStrategy.inspectAuxiliaryFiles(auxCtx);
    assert.equal(Array.isArray(auxFiles), true);

    assert.equal(new CliUsageError("bad").exitCode, 2);
    assert.equal(new CliCancelledError().exitCode, 1);
    const conflictItem: ConfigConflictItem = {
      kind: "setting_conflict" satisfies ConfigConflictKind,
      filePath: ".claude/settings.json",
      platform: "claude",
      keyOrSymbol: "agent",
      message: "Conflict",
    };
    const conflictErr = new ConfigConflictError([conflictItem]);
    assert.equal(conflictErr.exitCode, 1);
    assert.equal(conflictErr.conflicts.length, 1);
    assert.equal(conflictErr.name, "ConfigConflictError");
    assert.equal(
      new TemplateResolutionError("bad").name,
      "TemplateResolutionError",
    );
    assert.equal(validateVerificationCommand("node --test"), undefined);

    const targetDir = createTempDir("olcina-api-test-");
    try {
      const detection = detectProjectContext(targetDir);
      const values = buildDefaultAdapterValues(detection);
      const rendered = renderTemplateString("Name={{PROJECT_NAME}}", values);
      assert.equal(rendered, `Name=${detection.projectName}`);

      const blocks = extractManagedBlocks(
        "<!-- BEGIN:demo -->\nHi\n<!-- END:demo -->",
      );
      assert.equal(blocks.length, 1);
      assert.match(
        preserveManagedBlocks(
          "<!-- BEGIN:demo -->\nHi\n<!-- END:demo -->",
          "# Next\n",
        ),
        /<!-- BEGIN:demo -->/,
      );

      const plan = planHarnessInstallation({
        mode: "init",
        rootDir: targetDir,
        platforms: ["agents"],
      });
      assert.ok(plan.counts.create > 0);

      const initResult = await initHarness({
        rootDir: targetDir,
        platforms: ["agents"],
      });
      assert.equal(initResult.validation?.valid, true);

      const addResult = await addPlatforms({
        rootDir: targetDir,
        platforms: ["cursor"],
      });
      assert.equal(addResult.validation?.valid, true);

      const validation = validateProjectHarness({ rootDir: targetDir });
      assert.equal(validation.valid, true);
      const errObj = new HarnessValidationError(validation);
      assert.equal(errObj.result.valid, true);

      const colored = formatCliValidationReport(validation, { color: true });
      const plain = formatCliValidationReport(validation, { color: false });
      assert.match(colored, /PASS/);
      assert.match(plain, /SDD Harness Validation: PASS/);
      assert.doesNotMatch(plain, /\u001b\[/);

      const cliOutcome = await runCli(["--version"]);
      assert.equal(cliOutcome.exitCode, 0);
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("emits declaration files (.d.ts) completely free of @repo/agent-conf imports (R18, R20)", () => {
    const distDir = path.join(CLI_PACKAGE_ROOT, "dist");
    const dtsFiles = collectDtsFiles(distDir);
    assert.ok(dtsFiles.length > 0);

    for (const dtsPath of dtsFiles) {
      const content = fs.readFileSync(dtsPath, "utf8");
      assert.doesNotMatch(
        content,
        /@repo\/agent-conf/,
        `Declaration file ${path.relative(distDir, dtsPath)} must not reference @repo/agent-conf`,
      );
    }
  });
});
