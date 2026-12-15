import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  addPlatforms,
  AGENT_PLATFORMS,
  extractManagedBlocks,
  initHarness,
  planHarnessInstallation,
  preserveManagedBlocks,
  validateProjectHarness,
} from "@carlos-olcina/ia";
import {
  createTempDir,
  readFixtureFile,
  removeTempDir,
  snapshotDirectoryTree,
  writeFixtureFile,
} from "./helpers.ts";

describe("installer, multi-platform generation, conflict handling, and managed blocks", () => {
  it("installs all 9 platforms and core docs, passes project validation, and leaves unrelated .github/workflows intact (R11, R14)", async () => {
    const targetDir = createTempDir("olcina-install-all9-");
    try {
      writeFixtureFile(
        targetDir,
        "package.json",
        JSON.stringify({
          name: "multi-platform-app",
          description: "Sample Node TS project",
          scripts: {
            lint: "eslint .",
            typecheck: "tsc --noEmit",
            test: "node --test",
            build: "tsc -p tsconfig.build.json",
          },
          devDependencies: { typescript: "^5.8.0" },
        }),
      );
      writeFixtureFile(
        targetDir,
        ".github/workflows/ci.yml",
        "name: CI\non: [push]\n",
      );

      const result = await initHarness({
        rootDir: targetDir,
        platforms: AGENT_PLATFORMS,
        validate: true,
      });

      assert.equal(result.dryRun, false);
      assert.equal(result.validation?.valid, true);
      assert.equal(result.validation?.summary.errorCount, 0);
      assert.equal(result.validation?.summary.warningCount, 0);
      assert.deepEqual(
        result.validation?.summary.checkedPlatforms,
        AGENT_PLATFORMS,
      );

      for (const platform of AGENT_PLATFORMS) {
        assert.equal(
          fs.existsSync(path.join(targetDir, `.${platform}`)),
          true,
          `Missing generated .${platform} folder`,
        );
      }
      assert.equal(fs.existsSync(path.join(targetDir, "CLAUDE.md")), true);
      assert.equal(fs.existsSync(path.join(targetDir, "GEMINI.md")), true);
      assert.equal(
        readFixtureFile(targetDir, ".github/workflows/ci.yml"),
        "name: CI\non: [push]\n",
      );
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("extracts and preserves Turborepo and custom managed blocks without duplication on overwrite (R12)", async () => {
    const targetDir = createTempDir("olcina-managed-blocks-");
    try {
      const turboBlock = [
        "<!-- BEGIN:turborepo-agent-rules -->",
        "",
        "# This is NOT the Turborepo you know",
        "",
        "Custom Turborepo guidance preserved across overwrites.",
        "<!-- END:turborepo-agent-rules -->",
      ].join("\n");
      const extraBlock = [
        "<!-- BEGIN:custom-org-policy -->",
        "Keep security checks green.",
        "<!-- END:custom-org-policy -->",
      ].join("\n");

      writeFixtureFile(
        targetDir,
        "AGENTS.md",
        `${turboBlock}\n\n${extraBlock}\n\n---\n\n# Old AGENTS.md\n`,
      );
      writeFixtureFile(
        targetDir,
        "package.json",
        JSON.stringify({
          name: "turbo-app",
          scripts: {
            lint: "eslint .",
            typecheck: "tsc --noEmit",
            test: "node --test",
            build: "tsc",
          },
          devDependencies: { typescript: "^5.8.0" },
        }),
      );

      const extracted = extractManagedBlocks(
        readFixtureFile(targetDir, "AGENTS.md"),
      );
      assert.equal(extracted.length, 2);

      const merged = preserveManagedBlocks(
        readFixtureFile(targetDir, "AGENTS.md"),
        `${turboBlock}\n\n---\n\n# Fresh Harness\n`,
      );
      assert.equal(
        merged.match(/<!-- BEGIN:turborepo-agent-rules -->/g)?.length,
        1,
      );

      const result = await initHarness({
        rootDir: targetDir,
        platforms: ["agents", "claude"],
        conflictPolicy: "overwrite",
        validate: true,
      });

      assert.deepEqual(result.preservedManagedBlockFiles, ["AGENTS.md"]);
      assert.equal(result.validation?.valid, true);

      const updatedAgents = readFixtureFile(targetDir, "AGENTS.md");
      assert.match(updatedAgents, /<!-- BEGIN:turborepo-agent-rules -->/);
      assert.match(updatedAgents, /<!-- END:turborepo-agent-rules -->/);
      assert.match(updatedAgents, /<!-- BEGIN:custom-org-policy -->/);
      assert.match(updatedAgents, /# Harness Engineering/);
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("leaves existing files unmodified under skip policy and writes zero files in dry-run mode (R13, R16)", async () => {
    const targetDir = createTempDir("olcina-skip-dryrun-");
    try {
      const customAgents =
        "# Harness Engineering — Spec Driven Development\n\nDefault project agent is `leader` (`spec_author`, `implementer`, `reviewer`, `commiter`).\n";
      writeFixtureFile(targetDir, "AGENTS.md", customAgents);
      writeFixtureFile(
        targetDir,
        "docs/architecture.md",
        "# Custom Architecture\n\n## Project Structure\n\nsrc/\n\n## Principles\n\n1. Clean.\n\n## What Not To Do\n\n- None.\n",
      );

      const dryRunResult = await initHarness({
        rootDir: targetDir,
        platforms: ["cursor"],
        conflictPolicy: "skip",
        dryRun: true,
      });

      assert.equal(dryRunResult.dryRun, true);
      assert.equal(dryRunResult.writtenFiles.length, 0);
      assert.ok(dryRunResult.skippedFiles.includes("AGENTS.md"));
      assert.equal(dryRunResult.plan.counts.skip, 2);
      assert.equal(fs.existsSync(path.join(targetDir, ".cursor")), false);

      const addResult = await addPlatforms({
        rootDir: targetDir,
        platforms: ["cursor"],
        conflictPolicy: "skip",
        validate: true,
      });

      assert.equal(readFixtureFile(targetDir, "AGENTS.md"), customAgents);
      assert.match(
        readFixtureFile(targetDir, "docs/architecture.md"),
        /# Custom Architecture/,
      );
      assert.ok(addResult.skippedFiles.includes("AGENTS.md"));
      assert.ok(addResult.skippedFiles.includes("docs/architecture.md"));
      assert.equal(
        fs.existsSync(path.join(targetDir, ".cursor/rules/sdd-leader.mdc")),
        true,
      );
      assert.equal(addResult.validation?.valid, true);
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("reports validation failure when post-install harness validation detects broken existing files (R14)", async () => {
    const targetDir = createTempDir("olcina-post-validate-fail-");
    try {
      const beforeSnapshot = snapshotDirectoryTree(targetDir);
      assert.equal(beforeSnapshot.size, 0);

      writeFixtureFile(targetDir, "feature_list.json", "{ broken json");
      const result = await initHarness({
        rootDir: targetDir,
        platforms: ["codex"],
        conflictPolicy: "skip",
        validate: true,
      });

      assert.equal(result.validation?.valid, false);
      assert.ok(
        result.validation?.issues.some(
          (issue) => issue.code === "FEATURE_LIST_INVALID_JSON",
        ),
      );

      const standaloneCheck = validateProjectHarness({
        rootDir: targetDir,
        platforms: ["codex"],
      });
      assert.equal(standaloneCheck.valid, false);

      const plan = planHarnessInstallation({
        mode: "init",
        rootDir: targetDir,
        platforms: ["codex"],
      });
      assert.ok(plan.operations.length > 0);
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("defaults omitted conflictPolicy to merge in planHarnessInstallation, initHarness, and addPlatforms while preserving core/adapter files in add mode and non-AGENTS core/adapter files in init mode (R1, R4, R11, R12)", async () => {
    const targetDir = createTempDir("olcina-default-merge-policy-");
    try {
      const customArch =
        "# Architecture\n\n## Project Structure\n\nsrc/\n\n## Principles\n\n1. Clean.\n\n## What Not To Do\n\n- None.\n";
      const customBacklog = JSON.stringify(
        {
          project: "custom-project",
          description: "Preserve me",
          rules: {
            one_feature_at_a_time: true,
            require_tests_to_close: true,
            require_approved_spec_to_implement: true,
            valid_status: [
              "pending",
              "spec_ready",
              "in_progress",
              "done",
              "blocked",
            ],
            sdd_required_when: 'feature has "sdd": true',
          },
          features: [
            {
              name: "existing-feature",
              title: "Existing feature",
              description: "Must remain intact",
              sdd: true,
              status: "pending",
              acceptance_criteria: ["Keep existing feature backlog intact"],
            },
          ],
        },
        null,
        2,
      );
      writeFixtureFile(
        targetDir,
        "AGENTS.md",
        "<!-- BEGIN:custom-block -->\nKeep custom block\n<!-- END:custom-block -->\n\n# Old Client Guide\n",
      );
      writeFixtureFile(targetDir, "docs/architecture.md", customArch);
      writeFixtureFile(targetDir, "feature_list.json", customBacklog);
      writeFixtureFile(
        targetDir,
        ".claude/settings.json",
        JSON.stringify({ model: "claude-sonnet-4-5" }),
      );

      const defaultPlan = planHarnessInstallation({
        mode: "init",
        rootDir: targetDir,
        platforms: ["claude"],
      });
      assert.equal(
        defaultPlan.operations.find((op) => op.relativePath === "AGENTS.md")
          ?.action,
        "merge",
      );
      assert.equal(
        defaultPlan.operations.find(
          (op) => op.relativePath === "docs/architecture.md",
        )?.action,
        "skip",
      );
      assert.equal(
        defaultPlan.operations.find(
          (op) => op.relativePath === "feature_list.json",
        )?.action,
        "skip",
      );
      assert.equal(
        defaultPlan.operations.find(
          (op) => op.relativePath === ".claude/settings.json",
        )?.action,
        "merge",
      );
      assert.equal(defaultPlan.counts.merge, 2);

      const initRes = await initHarness({
        rootDir: targetDir,
        platforms: ["claude"],
      });
      assert.equal(initRes.plan.counts.merge, 2);
      assert.equal(
        readFixtureFile(targetDir, "docs/architecture.md"),
        customArch,
      );
      assert.equal(
        readFixtureFile(targetDir, "feature_list.json"),
        customBacklog,
      );
      assert.match(
        readFixtureFile(targetDir, "AGENTS.md"),
        /<!-- BEGIN:custom-block -->/,
      );
      assert.match(
        readFixtureFile(targetDir, "AGENTS.md"),
        /# Old Client Guide/,
      );

      // In add mode, even AGENTS.md is skipped when existing
      const beforeAgents = readFixtureFile(targetDir, "AGENTS.md");
      const addPlan = planHarnessInstallation({
        mode: "add",
        rootDir: targetDir,
        platforms: ["cursor"],
      });
      assert.equal(
        addPlan.operations.find((op) => op.relativePath === "AGENTS.md")
          ?.action,
        "skip",
      );
      const addRes = await addPlatforms({
        rootDir: targetDir,
        platforms: ["cursor"],
      });
      assert.equal(readFixtureFile(targetDir, "AGENTS.md"), beforeAgents);
      assert.equal(addRes.validation?.valid, true);
    } finally {
      removeTempDir(targetDir);
    }
  });
});
