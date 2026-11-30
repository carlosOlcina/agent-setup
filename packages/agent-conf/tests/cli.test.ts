import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { describe, it } from "node:test";
import {
  AGENT_PLATFORMS,
  runCli,
  type ValidationResult,
} from "@repo/agent-conf";
import {
  createTempDir,
  createValidProjectFixture,
  PACKAGE_ROOT,
  removeTempDir,
  snapshotDirectoryTree,
  writeFixtureFile,
} from "./helpers.ts";

const CLI_BIN_PATH = path.join(PACKAGE_ROOT, "dist/cli.js");

describe("agent-conf-validate read-only CLI", () => {
  it("validates packages/agent-conf in template mode via runCli and binary executable with human and JSON output across all 9 platforms (R9, R16)", () => {
    const helpResult = runCli(["--help"]);
    assert.equal(helpResult.exitCode, 0);
    assert.match(helpResult.stdout, /Read-only Spec Driven Development/i);
    assert.match(helpResult.stdout, /--platforms/);
    assert.equal(helpResult.stderr, "");

    const textResult = runCli(["--mode", "template", "--root", PACKAGE_ROOT]);
    assert.equal(textResult.exitCode, 0);
    assert.match(textResult.stdout, /SDD Harness Validation: PASS/);
    assert.match(
      textResult.stdout,
      /Platforms: agents, claude, codex, gemini, opencode, dsh, junie, cursor, github/,
    );

    const jsonResult = runCli([
      "--mode=template",
      `--root=${PACKAGE_ROOT}`,
      "--json",
    ]);
    assert.equal(jsonResult.exitCode, 0);
    const parsed = JSON.parse(jsonResult.stdout) as ValidationResult;
    assert.equal(parsed.valid, true);
    assert.equal(parsed.summary.mode, "template");
    assert.deepEqual(parsed.summary.checkedPlatforms, AGENT_PLATFORMS);

    const proc = spawnSync(
      process.execPath,
      [CLI_BIN_PATH, "--mode", "template", "--root", PACKAGE_ROOT, "--json"],
      { encoding: "utf8" },
    );
    assert.equal(proc.status, 0);
    const binParsed = JSON.parse(proc.stdout) as ValidationResult;
    assert.equal(binParsed.valid, true);
    assert.deepEqual(binParsed.summary.checkedPlatforms, AGENT_PLATFORMS);
  });

  it("supports --platforms <csv> and --platforms=<csv> filtering in project mode and fails when a requested platform is missing (R18)", () => {
    const projectDir = createValidProjectFixture({
      stack: "python",
      platforms: ["claude", "cursor", "github"],
    });
    try {
      const before = snapshotDirectoryTree(projectDir);

      const spaceFlagRes = runCli([
        "--mode",
        "project",
        "--root",
        projectDir,
        "--platforms",
        "cursor,claude,cursor",
        "--json",
      ]);
      assert.equal(spaceFlagRes.exitCode, 0, spaceFlagRes.stdout);
      const parsed = JSON.parse(spaceFlagRes.stdout) as ValidationResult;
      assert.equal(parsed.valid, true);
      assert.deepEqual(parsed.summary.checkedPlatforms, ["claude", "cursor"]);

      const equalsFlagRes = runCli([
        "--mode=project",
        `--root=${projectDir}`,
        "--platforms=github,cursor",
      ]);
      assert.equal(equalsFlagRes.exitCode, 0, equalsFlagRes.stdout);
      assert.match(equalsFlagRes.stdout, /Platforms: cursor, github/);

      const missingPlatformRes = runCli([
        "--mode",
        "project",
        "--root",
        projectDir,
        "--platforms",
        "claude,dsh",
        "--json",
      ]);
      assert.equal(missingPlatformRes.exitCode, 1);
      const missingParsed = JSON.parse(
        missingPlatformRes.stdout,
      ) as ValidationResult;
      assert.equal(missingParsed.valid, false);
      assert.deepEqual(missingParsed.summary.checkedPlatforms, [
        "claude",
        "dsh",
      ]);
      assert.ok(
        missingParsed.issues.some(
          (issue) =>
            issue.code === "HARNESS_MISSING_PATH" && issue.filePath === ".dsh",
        ),
      );

      const after = snapshotDirectoryTree(projectDir);
      assert.deepEqual(after, before);
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("returns exit code 1 when validation fails without modifying target files (R18)", () => {
    const projectDir = createValidProjectFixture({ stack: "python" });
    try {
      writeFixtureFile(
        projectDir,
        "docs/architecture.md",
        "# Architecture\n\n## Structure\n\n{{UNRESOLVED}}\n\n## Principles\n\nOk.\n\n## What Not To Do\n\nOk.\n",
      );
      const before = snapshotDirectoryTree(projectDir);

      const cliRes = runCli([
        "--mode",
        "project",
        "--root",
        projectDir,
        "--json",
      ]);
      assert.equal(cliRes.exitCode, 1);
      const parsed = JSON.parse(cliRes.stdout) as ValidationResult;
      assert.equal(parsed.valid, false);
      assert.ok(
        parsed.issues.some(
          (issue) => issue.code === "ADAPTER_UNRESOLVED_PLACEHOLDER",
        ),
      );

      const after = snapshotDirectoryTree(projectDir);
      assert.deepEqual(after, before);
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("rejects invalid --platforms values, template-mode --platforms, mutation subcommands, and unknown flags with exit code 2 and zero disk writes (R18)", () => {
    const sandboxDir = createTempDir("agent-conf-cli-readonly-");
    try {
      writeFixtureFile(sandboxDir, "existing.txt", "untouched\n");
      const before = snapshotDirectoryTree(sandboxDir);

      const invalidInvocations: readonly (readonly string[])[] = [
        ["init"],
        ["update"],
        ["install"],
        ["sync"],
        ["upgrade"],
        ["--write"],
        ["--platforms"],
        ["--platforms="],
        ["--platforms=claude,"],
        ["--platforms", "unknown_platform"],
        ["--mode", "template", "--platforms", "claude"],
        ["--platforms=claude", "--mode=template"],
      ];

      for (const args of invalidInvocations) {
        const res = runCli(args, sandboxDir);
        assert.equal(
          res.exitCode,
          2,
          `Expected exitCode 2 for args ${JSON.stringify(args)}`,
        );
        assert.equal(res.stdout, "");
        assert.match(res.stderr, /Usage error:/);
      }

      const binProc = spawnSync(
        process.execPath,
        [CLI_BIN_PATH, "--mode", "template", "--platforms", "claude"],
        {
          cwd: sandboxDir,
          encoding: "utf8",
        },
      );
      assert.equal(binProc.status, 2);
      assert.match(binProc.stderr, /Usage error:/);

      const after = snapshotDirectoryTree(sandboxDir);
      assert.deepEqual(after, before);
    } finally {
      removeTempDir(sandboxDir);
    }
  });
});
