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
} from "olcina-ia";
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
    const helpOutcome = await runCli(["--help"]);
    assert.equal(helpOutcome.exitCode, 0);
    assert.equal(helpOutcome.stderr, "");
    assert.match(helpOutcome.stdout, /olcina-ia/);
    assert.match(helpOutcome.stdout, /olcina/);
    assert.match(helpOutcome.stdout, /provisional/i);
    assert.match(helpOutcome.stdout, /--platforms/);
    assert.match(
      helpOutcome.stdout,
      /Initialize SDD harness, resolve placeholders, and configure selected platforms \(default\)/,
    );
    assert.doesNotMatch(helpOutcome.stdout, /Initialize English SDD harness/);

    const shortHelp = await runCli(["-h"]);
    assert.equal(shortHelp.exitCode, 0);

    const pkgManifest = JSON.parse(
      fs.readFileSync(path.join(CLI_PACKAGE_ROOT, "package.json"), "utf8"),
    ) as { version: string };
    assert.equal(PACKAGE_VERSION, pkgManifest.version);

    const versionOutcome = await runCli(["--version"]);
    assert.equal(versionOutcome.exitCode, 0);
    assert.equal(
      versionOutcome.stdout.trim(),
      `${PACKAGE_NAME} v${PACKAGE_VERSION} (provisional)`,
    );

    const binVersionProc = spawnSync(
      process.execPath,
      [path.join(CLI_PACKAGE_ROOT, "dist/cli.js"), "--version"],
      { encoding: "utf8" },
    );
    assert.equal(binVersionProc.status, 0);
    assert.equal(
      binVersionProc.stdout.trim(),
      `${PACKAGE_NAME} v${pkgManifest.version} (provisional)`,
    );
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

      // Non-interactive init with --no-validate
      const noValOutcome = await runCli(
        ["init", targetDir, "--yes", "--platforms", "claude", "--no-validate"],
        { isTTY: false, color: false },
      );
      assert.equal(noValOutcome.exitCode, 0);
      assert.match(noValOutcome.stdout, /olcina-ia init complete/);
      assert.equal(
        fs.existsSync(path.join(targetDir, ".claude/settings.json")),
        true,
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
});
