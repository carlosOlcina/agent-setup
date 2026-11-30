import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  AGENT_PLATFORMS,
  detectProjectPlatforms,
  formatValidationReport,
  stripManagedBlocks,
  validateHarness,
  type AgentPlatform,
} from "@repo/agent-conf";
import {
  createValidProjectFixture,
  PACKAGE_ROOT,
  readFixtureFile,
  removeTempDir,
  writeFixtureFile,
} from "./helpers.ts";

describe("agnostic project, platform auto-detection, filtering, adapter, and canonical parity validation", () => {
  it("validates heterogeneous Python, Go, and Rust projects with all 9 platforms and no package.json (R17, R19)", () => {
    for (const stack of ["python", "go", "rust"] as const) {
      const projectDir = createValidProjectFixture({ stack });
      try {
        assert.equal(
          fs.existsSync(path.join(projectDir, "package.json")),
          false,
        );

        const result = validateHarness({
          rootDir: projectDir,
          mode: "project",
        });

        assert.equal(
          result.valid,
          true,
          `Expected ${stack} project to pass:\n${formatValidationReport(result)}`,
        );
        assert.equal(result.summary.errorCount, 0);
        assert.deepEqual(result.summary.checkedPlatforms, AGENT_PLATFORMS);
      } finally {
        removeTempDir(projectDir);
      }
    }
  });

  it("auto-detects present platforms in project mode, ignores .github/workflows without Copilot markers, requires CLAUDE.md/GEMINI.md conditionally, and rejects zero platforms (R17)", () => {
    const subsetDir = createValidProjectFixture({
      stack: "python",
      platforms: ["junie", "cursor"],
    });
    try {
      // Add .github/workflows/ci.yml without Copilot markers: must NOT activate github
      writeFixtureFile(
        subsetDir,
        ".github/workflows/ci.yml",
        "name: CI\non: [push]\n",
      );
      assert.equal(fs.existsSync(path.join(subsetDir, "CLAUDE.md")), false);
      assert.equal(fs.existsSync(path.join(subsetDir, "GEMINI.md")), false);
      assert.deepEqual(detectProjectPlatforms(subsetDir), ["junie", "cursor"]);

      const result = validateHarness({ rootDir: subsetDir, mode: "project" });
      assert.equal(result.valid, true, formatValidationReport(result));
      assert.deepEqual(result.summary.checkedPlatforms, ["junie", "cursor"]);

      // Adding .github/copilot-instructions.md activates github (missing .github/agents -> error)
      writeFixtureFile(
        subsetDir,
        ".github/copilot-instructions.md",
        "# Copilot\nRead AGENTS.md and follow leader with spec_author, implementer, reviewer, commiter.\n",
      );
      assert.deepEqual(detectProjectPlatforms(subsetDir), [
        "junie",
        "cursor",
        "github",
      ]);
      const withPartialGithub = validateHarness({
        rootDir: subsetDir,
        mode: "project",
      });
      assert.equal(withPartialGithub.valid, false);
      assert.ok(
        withPartialGithub.issues.some(
          (issue) =>
            issue.code === "HARNESS_MISSING_PATH" &&
            issue.filePath === ".github/agents",
        ),
      );
    } finally {
      removeTempDir(subsetDir);
    }

    // Zero platforms present -> HARNESS_MISSING_PATH on "."
    const zeroDir = createValidProjectFixture({
      stack: "go",
      platforms: [],
    });
    try {
      const zeroRes = validateHarness({ rootDir: zeroDir, mode: "project" });
      assert.equal(zeroRes.valid, false);
      assert.deepEqual(zeroRes.summary.checkedPlatforms, []);
      assert.ok(
        zeroRes.issues.some(
          (issue) =>
            issue.code === "HARNESS_MISSING_PATH" && issue.filePath === ".",
        ),
      );
    } finally {
      removeTempDir(zeroDir);
    }

    // Missing CLAUDE.md when .claude is active -> HARNESS_MISSING_PATH
    const claudeOnlyDir = createValidProjectFixture({
      stack: "rust",
      platforms: ["claude"],
    });
    try {
      fs.unlinkSync(path.join(claudeOnlyDir, "CLAUDE.md"));
      const missingEntry = validateHarness({
        rootDir: claudeOnlyDir,
        mode: "project",
      });
      assert.equal(missingEntry.valid, false);
      assert.ok(
        missingEntry.issues.some(
          (issue) =>
            issue.code === "HARNESS_MISSING_PATH" &&
            issue.filePath === "CLAUDE.md",
        ),
      );
    } finally {
      removeTempDir(claudeOnlyDir);
    }
  });

  it("validates exclusively requested platforms via ValidateHarnessOptions.platforms and throws TypeError on invalid filters (R18)", () => {
    const projectDir = createValidProjectFixture({
      stack: "python",
      platforms: ["claude", "cursor", "github"],
    });
    try {
      // Corrupt an unselected platform (.cursor) — must be ignored when filtering to ["claude", "github"]
      writeFixtureFile(projectDir, ".cursor/rules/sdd-leader.mdc", "broken\n");

      const filtered = validateHarness({
        rootDir: projectDir,
        mode: "project",
        platforms: ["github", "claude"],
      });
      assert.equal(filtered.valid, true, formatValidationReport(filtered));
      assert.deepEqual(filtered.summary.checkedPlatforms, ["claude", "github"]);

      // Missing requested platform -> HARNESS_MISSING_PATH
      const missingReq = validateHarness({
        rootDir: projectDir,
        mode: "project",
        platforms: ["claude", "gemini"],
      });
      assert.equal(missingReq.valid, false);
      assert.deepEqual(missingReq.summary.checkedPlatforms, [
        "claude",
        "gemini",
      ]);
      assert.ok(
        missingReq.issues.some(
          (issue) =>
            issue.code === "HARNESS_MISSING_PATH" &&
            issue.filePath === "GEMINI.md",
        ),
      );

      // Invalid programmatic options throw TypeError
      assert.throws(
        () =>
          validateHarness({
            rootDir: projectDir,
            mode: "project",
            platforms: [],
          }),
        TypeError,
      );
      assert.throws(
        () =>
          validateHarness({
            rootDir: projectDir,
            mode: "project",
            platforms: ["invalid_tool" as AgentPlatform],
          }),
        TypeError,
      );
      assert.throws(
        () =>
          validateHarness({
            rootDir: projectDir,
            mode: "template",
            platforms: ["claude"],
          }),
        TypeError,
      );
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("rejects unresolved placeholders, TODO(agent-conf) markers, missing adapter sections, and invalid/empty verification commands with file and line (R17)", () => {
    const projectDir = createValidProjectFixture({
      stack: "python",
      platforms: ["agents"],
    });
    try {
      writeFixtureFile(
        projectDir,
        "docs/architecture.md",
        "# Architecture\n\n## Overview\n\nProject {{PROJECT_NAME}} overview.\n",
      );
      writeFixtureFile(
        projectDir,
        "docs/conventions.md",
        "# Conventions\n\n## Language\n\nTODO(agent-conf) fill this in.\n",
      );
      writeFixtureFile(
        projectDir,
        "docs/verification.md",
        `# Verification

## Commands

| Check | Command | Status |
|---|---|---|
| **Lint** | \`ruff check .\` | Mandatory |
| **Tests** | \`pytest\` | Pending configuration |
| **Typecheck** | TBD | Mandatory |
| **Build** | no backticks here | Mandatory |
`,
      );

      const result = validateHarness({ rootDir: projectDir, mode: "project" });
      assert.equal(result.valid, false);

      const unresolvedArch = result.issues.find(
        (issue) =>
          issue.code === "ADAPTER_UNRESOLVED_PLACEHOLDER" &&
          issue.filePath === "docs/architecture.md",
      );
      assert.ok(unresolvedArch);
      assert.equal(unresolvedArch.line, 5);

      const unresolvedConv = result.issues.find(
        (issue) =>
          issue.code === "ADAPTER_UNRESOLVED_PLACEHOLDER" &&
          issue.filePath === "docs/conventions.md",
      );
      assert.ok(unresolvedConv);
      assert.equal(unresolvedConv.line, 5);

      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "ADAPTER_MISSING_SECTION" &&
            issue.filePath === "docs/architecture.md",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "ADAPTER_MISSING_SECTION" &&
            issue.filePath === "docs/conventions.md",
        ),
      );

      const emptyCmdIssues = result.issues.filter(
        (issue) =>
          issue.code === "VERIFICATION_EMPTY_COMMAND" &&
          issue.filePath === "docs/verification.md",
      );
      assert.equal(emptyCmdIssues.length, 3);
      assert.deepEqual(
        emptyCmdIssues.map((issue) => issue.line),
        [8, 9, 10],
      );
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("rejects residual Spanish in canonical SDD files and active entry files while ignoring managed blocks (R15)", () => {
    const projectDir = createValidProjectFixture({
      stack: "python",
      withManagedBlock: true,
      platforms: ["claude", "gemini"],
    });
    try {
      const agentsWithSpanishInManagedBlock = readFixtureFile(
        projectDir,
        "AGENTS.md",
      ).replace(
        "# Managed block from external tooling",
        "# Bloque gestionado externo con tildes áéíóú",
      );
      writeFixtureFile(
        projectDir,
        "AGENTS.md",
        agentsWithSpanishInManagedBlock,
      );

      const managedOnlyRes = validateHarness({
        rootDir: projectDir,
        mode: "project",
      });
      assert.equal(
        managedOnlyRes.valid,
        true,
        formatValidationReport(managedOnlyRes),
      );

      writeFixtureFile(
        projectDir,
        "CLAUDE.md",
        `${readFixtureFile(projectDir, "CLAUDE.md")}\n- Reglas del proyecto en español.\n`,
      );
      writeFixtureFile(
        projectDir,
        "GEMINI.md",
        `${readFixtureFile(projectDir, "GEMINI.md")}\n- Revisión obligatoria.\n`,
      );

      const spanishRes = validateHarness({
        rootDir: projectDir,
        mode: "project",
      });
      assert.equal(spanishRes.valid, false);

      assert.ok(
        spanishRes.issues.some(
          (issue) =>
            issue.code === "NON_ENGLISH_CONTENT" &&
            issue.filePath === "CLAUDE.md" &&
            (issue.line ?? 0) > 1,
        ),
      );
      assert.ok(
        spanishRes.issues.some(
          (issue) =>
            issue.code === "NON_ENGLISH_CONTENT" &&
            issue.filePath === "GEMINI.md" &&
            (issue.line ?? 0) > 1,
        ),
      );
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("requires all 9 platforms plus CLAUDE.md and GEMINI.md under unqualified canonicalTemplateRoot and detects file drift while ignoring AGENTS.md managed blocks (R19)", () => {
    const stripped = stripManagedBlocks(
      "<!-- BEGIN:tool -->\nignored\n<!-- END:tool -->\n\n---\n\n# Title\n\n---\n\nFooter\n",
    );
    assert.equal(stripped, "# Title\n\n---\n\nFooter\n");

    // Subset fixture fails unqualified canonicalTemplateRoot because missing platforms are required
    const subsetDir = createValidProjectFixture({
      stack: "python",
      platforms: ["agents", "claude", "codex"],
    });
    try {
      const subsetCanonical = validateHarness({
        rootDir: subsetDir,
        mode: "project",
        canonicalTemplateRoot: PACKAGE_ROOT,
      });
      assert.equal(subsetCanonical.valid, false);
      assert.deepEqual(
        subsetCanonical.summary.checkedPlatforms,
        AGENT_PLATFORMS,
      );
      assert.ok(
        subsetCanonical.issues.some(
          (issue) =>
            issue.code === "HARNESS_MISSING_PATH" &&
            issue.filePath === "GEMINI.md",
        ),
      );
      assert.ok(
        subsetCanonical.issues.some(
          (issue) =>
            issue.code === "HARNESS_MISSING_PATH" && issue.filePath === ".dsh",
        ),
      );
    } finally {
      removeTempDir(subsetDir);
    }

    // Full 9-platform fixture passes canonical parity and detects drift
    const fullDir = createValidProjectFixture({
      stack: "python",
      withManagedBlock: true,
    });
    try {
      const validRes = validateHarness({
        rootDir: fullDir,
        mode: "project",
        canonicalTemplateRoot: PACKAGE_ROOT,
      });
      assert.equal(validRes.valid, true, formatValidationReport(validRes));
      assert.deepEqual(validRes.summary.checkedPlatforms, AGENT_PLATFORMS);

      writeFixtureFile(
        fullDir,
        "GEMINI.md",
        `${readFixtureFile(fullDir, "GEMINI.md")}\n- Extra drifted line.\n`,
      );
      writeFixtureFile(
        fullDir,
        ".cursor/rules/sdd-leader.mdc",
        `${readFixtureFile(fullDir, ".cursor/rules/sdd-leader.mdc")}\n- Extra drifted cursor line.\n`,
      );

      const driftedRes = validateHarness({
        rootDir: fullDir,
        mode: "project",
        canonicalTemplateRoot: PACKAGE_ROOT,
      });
      assert.equal(driftedRes.valid, false);
      assert.ok(
        driftedRes.issues.some(
          (issue) =>
            issue.code === "CANONICAL_SYNC_MISMATCH" &&
            issue.filePath === "GEMINI.md",
        ),
      );
      assert.ok(
        driftedRes.issues.some(
          (issue) =>
            issue.code === "CANONICAL_SYNC_MISMATCH" &&
            issue.filePath === ".cursor/rules/sdd-leader.mdc",
        ),
      );
    } finally {
      removeTempDir(fullDir);
    }
  });
});
