import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { describe, it } from "node:test";
import {
  AGENT_PLATFORMS,
  type HarnessOperationResult,
  PACKAGE_NAME,
  PACKAGE_VERSION,
  runCli,
  type ValidationResult,
} from "@carlos-olcina/ia";
import {
  CLI_PACKAGE_ROOT,
  createTempDir,
  readFixtureFile,
  removeTempDir,
  snapshotDirectoryTree,
  writeFixtureFile,
} from "./helpers.ts";

describe("CLI subcommands, non-interactive flags, JSON output, and error exit codes", () => {
  it("prints help and version cleanly with exit code 0 (R15)", async () => {
    const removedAlias = `${"olc"}${"ina"}`;
    const removedAliasPattern = new RegExp(
      `(?<![a-zA-Z0-9-])${removedAlias}(?![a-zA-Z0-9-])`,
    );
    const globalInstallPattern = new RegExp(
      `\\bnpm\\s+(?:install|i)\\s+-g\\b`,
      "i",
    );

    const helpOutcome = await runCli(["--help"]);
    assert.equal(helpOutcome.exitCode, 0);
    assert.equal(helpOutcome.stderr, "");
    const usageBlock = helpOutcome.stdout.match(/Usage:\n([\s\S]*?)\n\n/)?.[1];
    assert.equal(
      usageBlock,
      "  npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]",
    );
    assert.match(
      helpOutcome.stdout,
      /^Package: @carlos-olcina\/ia \(binary: olcina-ia\)$/m,
    );
    assert.doesNotMatch(
      helpOutcome.stdout,
      /^\s*olcina-ia\s+\[init\|add\|validate\]/m,
    );
    assert.doesNotMatch(
      helpOutcome.stdout,
      /^\s*@carlos-olcina\/ia\s+\[init\|add\|validate\]/m,
    );
    assert.doesNotMatch(helpOutcome.stdout, removedAliasPattern);
    assert.doesNotMatch(helpOutcome.stdout, globalInstallPattern);
    assert.doesNotMatch(helpOutcome.stdout, /provisional/i);
    assert.match(helpOutcome.stdout, /--platforms/);
    assert.match(helpOutcome.stdout, /--merge/);
    assert.match(
      helpOutcome.stdout,
      /Initialize SDD harness, resolve placeholders, and configure selected platforms \(default\)/,
    );
    assert.doesNotMatch(helpOutcome.stdout, /Initialize English SDD harness/);

    const shortHelp = await runCli(["-h"]);
    assert.equal(shortHelp.exitCode, 0);
    assert.equal(shortHelp.stdout, helpOutcome.stdout);
    assert.equal(shortHelp.stderr, "");

    const pkgManifest = JSON.parse(
      fs.readFileSync(path.join(CLI_PACKAGE_ROOT, "package.json"), "utf8"),
    ) as { version: string };
    assert.equal(PACKAGE_VERSION, pkgManifest.version);

    const versionOutcome = await runCli(["--version"]);
    assert.equal(versionOutcome.exitCode, 0);
    assert.equal(
      versionOutcome.stdout,
      `${PACKAGE_NAME} v${PACKAGE_VERSION}\n`,
    );
    assert.doesNotMatch(versionOutcome.stdout, /provisional/i);

    const shortVersionOutcome = await runCli(["-v"]);
    assert.equal(shortVersionOutcome.exitCode, 0);
    assert.equal(
      shortVersionOutcome.stdout,
      `${PACKAGE_NAME} v${PACKAGE_VERSION}\n`,
    );
    assert.equal(shortVersionOutcome.stderr, "");

    const binVersionProc = spawnSync(
      process.execPath,
      [path.join(CLI_PACKAGE_ROOT, "dist/cli.js"), "--version"],
      { encoding: "utf8" },
    );
    assert.equal(binVersionProc.status, 0);
    assert.equal(
      binVersionProc.stdout,
      `${PACKAGE_NAME} v${pkgManifest.version}\n`,
    );
    assert.doesNotMatch(binVersionProc.stdout, /provisional/i);
  });

  it("executes default init, add, validate, --dry-run, --no-validate, --skip-existing, --overwrite, and --json deterministically (R14, R15, R16)", async () => {
    const targetDir = createTempDir("olcina-cli-cmds-");
    try {
      writeFixtureFile(
        targetDir,
        "package.json",
        JSON.stringify({
          name: "cli-test-repo",
          scripts: {
            lint: "eslint .",
            typecheck: "tsc --noEmit",
            test: "node --test",
            build: "tsc",
          },
          devDependencies: { typescript: "^5.8.0" },
        }),
      );

      // Dry-run default init (omitting "init" subcommand)
      const dryOutcome = await runCli(
        [
          "--yes",
          "--root",
          targetDir,
          "--platforms=claude,cursor",
          "--dry-run",
          "--json",
        ],
        { isTTY: false, color: false },
      );
      assert.equal(dryOutcome.exitCode, 0);
      const dryJson = JSON.parse(dryOutcome.stdout) as HarnessOperationResult;
      assert.equal(dryJson.command, "init");
      assert.equal(dryJson.dryRun, true);
      assert.equal(dryJson.writtenFiles.length, 0);
      assert.equal(fs.existsSync(path.join(targetDir, "AGENTS.md")), false);

      // Dry-run text output prefix (R10)
      const dryTextOutcome = await runCli(
        ["init", "--yes", "--root", targetDir, "--platforms=claude", "--dry-run"],
        { isTTY: false, color: false },
      );
      assert.equal(dryTextOutcome.exitCode, 0);
      assert.match(dryTextOutcome.stdout, /^@carlos-olcina\/ia init \(dry-run\)/);

      // Non-interactive init with --no-validate
      const noValOutcome = await runCli(
        ["init", targetDir, "--yes", "--platforms", "claude", "--no-validate"],
        { isTTY: false, color: false },
      );
      assert.equal(noValOutcome.exitCode, 0);
      assert.match(noValOutcome.stdout, /^@carlos-olcina\/ia init complete/);
      assert.equal(
        fs.existsSync(path.join(targetDir, ".claude/settings.json")),
        true,
      );

      // Add dry-run and complete text output prefixes (R10)
      const addDryTextOutcome = await runCli(
        [
          "add",
          "--root",
          targetDir,
          "--platforms",
          "codex",
          "--yes",
          "--dry-run",
        ],
        { isTTY: false, color: false },
      );
      assert.equal(addDryTextOutcome.exitCode, 0);
      assert.match(
        addDryTextOutcome.stdout,
        /^@carlos-olcina\/ia add \(dry-run\)/,
      );

      // Add another platform with --skip-existing and --json
      const addOutcome = await runCli(
        [
          "add",
          "--root",
          targetDir,
          "--platforms",
          "codex",
          "--yes",
          "--skip-existing",
          "--json",
        ],
        { isTTY: false, color: false },
      );
      assert.equal(addOutcome.exitCode, 0);
      const addJson = JSON.parse(addOutcome.stdout) as HarnessOperationResult;
      assert.equal(addJson.command, "add");
      assert.equal(addJson.validation?.valid, true);
      assert.ok(addJson.skippedFiles.includes("AGENTS.md"));
      assert.equal(
        fs.existsSync(path.join(targetDir, ".codex/config.toml")),
        true,
      );

      const addCompleteTextOutcome = await runCli(
        [
          "add",
          "--root",
          targetDir,
          "--platforms",
          "codex",
          "--yes",
          "--skip-existing",
          "--no-validate",
        ],
        { isTTY: false, color: false },
      );
      assert.equal(addCompleteTextOutcome.exitCode, 0);
      assert.match(
        addCompleteTextOutcome.stdout,
        /^@carlos-olcina\/ia add complete/,
      );

      // Overwrite AGENTS.md while preserving managed block
      writeFixtureFile(
        targetDir,
        "AGENTS.md",
        "<!-- BEGIN:custom-block -->\nKeep me\n<!-- END:custom-block -->\n\n# Old\n",
      );
      const overwriteOutcome = await runCli(
        [
          "init",
          "--root",
          targetDir,
          "--platforms",
          "claude,codex",
          "--yes",
          "--overwrite",
          "--json",
        ],
        { isTTY: false, color: false },
      );
      assert.equal(overwriteOutcome.exitCode, 0);
      const overwriteJson = JSON.parse(
        overwriteOutcome.stdout,
      ) as HarnessOperationResult;
      assert.deepEqual(overwriteJson.preservedManagedBlockFiles, ["AGENTS.md"]);
      assert.match(
        readFixtureFile(targetDir, "AGENTS.md"),
        /<!-- BEGIN:custom-block -->/,
      );

      // Read-only validate subcommand with --platforms filter
      const validateOutcome = await runCli(
        ["validate", "--root", targetDir, "--platforms", "claude", "--json"],
        { isTTY: false, color: false },
      );
      assert.equal(validateOutcome.exitCode, 0);
      const validateJson = JSON.parse(
        validateOutcome.stdout,
      ) as ValidationResult;
      assert.equal(validateJson.valid, true);
      assert.deepEqual(validateJson.summary.checkedPlatforms, ["claude"]);

      // Validation failure returns exit code 1
      writeFixtureFile(targetDir, "feature_list.json", "{invalid");
      const failedValidate = await runCli(["validate", "--root", targetDir], {
        isTTY: false,
        color: false,
      });
      assert.equal(failedValidate.exitCode, 1);
      assert.match(failedValidate.stdout, /FAIL/);

      // Post-install validation failure on init returns exit code 1
      const failedInit = await runCli(
        [
          "init",
          "--root",
          targetDir,
          "--platforms",
          "claude",
          "--yes",
          "--skip-existing",
        ],
        { isTTY: false, color: false },
      );
      assert.equal(failedInit.exitCode, 1);
      assert.match(failedInit.stdout, /FAIL/);
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("rejects invalid flags, platform tokens, conflicting options, missing add platforms, and non-TTY interactive invocations with exit code 2 and zero disk writes (R17)", async () => {
    const targetDir = createTempDir("olcina-cli-errors-");
    try {
      const before = snapshotDirectoryTree(targetDir);

      const invalidCases: readonly {
        readonly label: string;
        readonly argv: readonly string[];
        readonly isTTY: boolean;
      }[] = [
        {
          label: "unknown flag",
          argv: ["init", "--root", targetDir, "--unknown-flag"],
          isTTY: true,
        },
        {
          label: "missing --root value",
          argv: ["init", "--root"],
          isTTY: true,
        },
        {
          label: "unknown platform token",
          argv: [
            "init",
            "--yes",
            "--root",
            targetDir,
            "--platforms",
            "claude,invalid",
          ],
          isTTY: false,
        },
        {
          label: "empty platform segment",
          argv: ["init", "--yes", "--root", targetDir, "--platforms=claude,"],
          isTTY: false,
        },
        {
          label: "mutually exclusive overwrite and skip-existing",
          argv: [
            "init",
            "--yes",
            "--root",
            targetDir,
            "--overwrite",
            "--skip-existing",
          ],
          isTTY: false,
        },
        {
          label: "conflicting positional dir and --root",
          argv: ["init", targetDir, "--root", targetDir, "--yes"],
          isTTY: false,
        },
        {
          label: "add --yes without --platforms",
          argv: ["add", "--yes", "--root", targetDir],
          isTTY: false,
        },
        {
          label: "non-TTY init without --yes",
          argv: ["init", "--root", targetDir],
          isTTY: false,
        },
        {
          label: "non-TTY add without --yes",
          argv: ["add", "--root", targetDir, "--platforms", AGENT_PLATFORMS[0]],
          isTTY: false,
        },
        {
          label: "validate with --overwrite",
          argv: ["validate", "--root", targetDir, "--overwrite"],
          isTTY: false,
        },
        {
          label: "mutually exclusive merge and overwrite",
          argv: [
            "init",
            "--yes",
            "--root",
            targetDir,
            "--merge",
            "--overwrite",
          ],
          isTTY: false,
        },
        {
          label: "mutually exclusive merge and skip-existing",
          argv: [
            "add",
            "--yes",
            "--root",
            targetDir,
            "--platforms",
            "claude",
            "--merge",
            "--skip-existing",
          ],
          isTTY: false,
        },
        {
          label: "validate with --merge",
          argv: ["validate", "--root", targetDir, "--merge"],
          isTTY: false,
        },
      ];

      for (const testCase of invalidCases) {
        const outcome = await runCli(testCase.argv, {
          cwd: targetDir,
          isTTY: testCase.isTTY,
          color: false,
        });
        assert.equal(
          outcome.exitCode,
          2,
          `Expected exitCode 2 for ${testCase.label}, got ${String(outcome.exitCode)}`,
        );
        assert.equal(outcome.stdout, "");
        assert.match(outcome.stderr, /^Usage error:/);
        assert.doesNotMatch(outcome.stderr, /\n\s+at\s+/);
      }

      const after = snapshotDirectoryTree(targetDir);
      assert.deepEqual([...after.entries()], [...before.entries()]);
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("supports --merge and default merge non-interactively and exits with status 1 without stack traces on ConfigConflictError (R2, R4, R13, R15, R16)", async () => {
    const targetDir = createTempDir("olcina-cli-merge-");
    try {
      writeFixtureFile(
        targetDir,
        "package.json",
        JSON.stringify({
          name: "cli-merge-repo",
          scripts: {
            lint: "eslint .",
            typecheck: "tsc --noEmit",
            test: "node --test",
            build: "tsc",
          },
          devDependencies: { typescript: "^5.8.0" },
        }),
      );
      writeFixtureFile(
        targetDir,
        ".claude/settings.json",
        JSON.stringify({ model: "claude-sonnet-4-5", env: { CI: "true" } }),
      );

      // Default omitted conflict flag on init merges non-destructively
      const defaultInit = await runCli(
        [
          "init",
          "--yes",
          "--root",
          targetDir,
          "--platforms",
          "claude",
          "--json",
        ],
        { isTTY: false, color: false },
      );
      assert.equal(defaultInit.exitCode, 0);
      const initJson = JSON.parse(defaultInit.stdout) as HarnessOperationResult;
      assert.ok(initJson.plan.counts.merge >= 1);
      const claudeSettings = JSON.parse(
        readFixtureFile(targetDir, ".claude/settings.json"),
      ) as { agent: string; model: string; env: Record<string, string> };
      assert.equal(claudeSettings.agent, "leader");
      assert.equal(claudeSettings.model, "claude-sonnet-4-5");
      assert.equal(claudeSettings.env.CI, "true");

      // Explicit --merge on add merges codex TOML non-destructively
      writeFixtureFile(
        targetDir,
        ".codex/config.toml",
        'model = "o3"\n\n[profiles.fast]\napproval_policy = "on-request"\n',
      );
      const explicitAddMerge = await runCli(
        [
          "add",
          "--yes",
          "--root",
          targetDir,
          "--platforms",
          "codex",
          "--merge",
          "--json",
        ],
        { isTTY: false, color: false },
      );
      assert.equal(explicitAddMerge.exitCode, 0);
      const codexToml = readFixtureFile(targetDir, ".codex/config.toml");
      assert.match(codexToml, /model = "o3"/);
      assert.match(codexToml, /\[profiles\.fast\]/);
      assert.match(codexToml, /multi_agent = true/);

      // Conflicting key exits 1 on stderr without stack trace and without mutating disk
      writeFixtureFile(
        targetDir,
        ".claude/settings.json",
        JSON.stringify({ agent: "reviewer" }),
      );
      const beforeConflict = snapshotDirectoryTree(targetDir);
      const conflictOutcome = await runCli(
        ["init", "--yes", "--root", targetDir, "--platforms", "claude"],
        { isTTY: false, color: false },
      );
      assert.equal(conflictOutcome.exitCode, 1);
      assert.equal(conflictOutcome.stdout, "");
      assert.match(conflictOutcome.stderr, /\[setting_conflict\]/);
      assert.match(conflictOutcome.stderr, /\.claude\/settings\.json/);
      assert.doesNotMatch(conflictOutcome.stderr, /\n\s+at\s+/);
      const afterConflict = snapshotDirectoryTree(targetDir);
      assert.deepEqual(
        [...afterConflict.entries()],
        [...beforeConflict.entries()],
      );
    } finally {
      removeTempDir(targetDir);
    }
  });
});
