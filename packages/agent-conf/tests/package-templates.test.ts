import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  AGENT_PLATFORMS,
  assertValidHarness,
  DSH_PRESET_ID_BY_AGENT,
  formatValidationReport,
  HarnessValidationError,
  parseYaml,
  SDD_AGENTS,
  TEMPLATE_FORBIDDEN_DOT_DIRS,
  validateHarness,
} from "@repo/agent-conf";
import {
  createValidTemplateFixture,
  PACKAGE_ROOT,
  readFixtureFile,
  removeTempDir,
  writeFixtureFile,
} from "./helpers.ts";

describe("packages/agent-conf static multi-platform templates and package contract", () => {
  it("exposes internal @repo/agent-conf package with zero runtime dependencies and CLI bin (R9)", () => {
    const pkgJson = JSON.parse(
      fs.readFileSync(path.join(PACKAGE_ROOT, "package.json"), "utf8"),
    ) as Record<string, unknown>;

    assert.equal(pkgJson.name, "@repo/agent-conf");
    assert.equal(pkgJson.private, true);
    assert.equal(pkgJson.dependencies, undefined);
    assert.deepEqual(pkgJson.bin, {
      "agent-conf-validate": "./dist/cli.js",
    });
    assert.equal(typeof validateHarness, "function");
    assert.equal(typeof assertValidHarness, "function");
    assert.equal(typeof formatValidationReport, "function");
  });

  it("organizes all nine dot-free platform directories and forbids all nine dot-prefixed directories (R1, R16)", () => {
    assert.deepEqual(AGENT_PLATFORMS, [
      "agents",
      "claude",
      "codex",
      "gemini",
      "opencode",
      "dsh",
      "junie",
      "cursor",
      "github",
    ]);

    for (const platform of AGENT_PLATFORMS) {
      assert.equal(
        fs.existsSync(path.join(PACKAGE_ROOT, platform)),
        true,
        `Missing dot-free platform directory "${platform}/"`,
      );
    }

    for (const dotDir of TEMPLATE_FORBIDDEN_DOT_DIRS) {
      assert.equal(
        fs.existsSync(path.join(PACKAGE_ROOT, dotDir)),
        false,
        `Template package must not contain "${dotDir}"`,
      );
    }
  });

  it("provides root entry templates AGENTS.md, CLAUDE.md, and GEMINI.md documenting all nine platforms and default leader orchestration (R2)", () => {
    const agentsMd = fs.readFileSync(
      path.join(PACKAGE_ROOT, "AGENTS.md"),
      "utf8",
    );
    const claudeMd = fs.readFileSync(
      path.join(PACKAGE_ROOT, "CLAUDE.md"),
      "utf8",
    );
    const geminiMd = fs.readFileSync(
      path.join(PACKAGE_ROOT, "GEMINI.md"),
      "utf8",
    );

    for (const dotDir of TEMPLATE_FORBIDDEN_DOT_DIRS) {
      assert.ok(
        agentsMd.includes(`${dotDir}/`),
        `AGENTS.md must document "${dotDir}/"`,
      );
    }
    assert.match(agentsMd, /\bdefault\b[\s\S]{0,60}\bleader\b/i);
    assert.ok(claudeMd.trimStart().startsWith("@AGENTS.md"));
    assert.match(claudeMd, /settings\.json/);
    assert.match(claudeMd, /\bleader\b/);
    assert.match(geminiMd, /AGENTS\.md/);
    assert.match(geminiMd, /\bleader\b/);
  });

  it("includes exclusively the five pure SDD workflow agents across all nine platforms with required naming and Cordis IDs (R3)", () => {
    const expectedMd = SDD_AGENTS.map((name) => `${name}.md`).sort();
    const expectedToml = SDD_AGENTS.map((name) => `${name}.toml`).sort();
    const expectedCopilot = SDD_AGENTS.map((name) => `${name}.agent.md`).sort();

    for (const dir of [
      "agents/agents",
      "claude/agents",
      "gemini/agents",
      "opencode/agents",
      "junie/agents",
      "cursor/agents",
    ]) {
      assert.deepEqual(
        fs.readdirSync(path.join(PACKAGE_ROOT, dir)).sort(),
        expectedMd,
        `Unexpected agent list in ${dir}`,
      );
    }

    assert.deepEqual(
      fs.readdirSync(path.join(PACKAGE_ROOT, "codex/agents")).sort(),
      expectedToml,
    );
    assert.deepEqual(
      fs.readdirSync(path.join(PACKAGE_ROOT, "github/agents")).sort(),
      expectedCopilot,
    );

    const parsedPatch = parseYaml(
      fs.readFileSync(path.join(PACKAGE_ROOT, "dsh/cordis.patch.yml"), "utf8"),
    );
    assert.equal(parsedPatch.ok, true);
    if (parsedPatch.ok) {
      const insert = (parsedPatch.data as Record<string, unknown>)
        .insert as readonly Record<string, unknown>[];
      const presetIds = insert
        .filter((entry) => entry.name === "@deepseek-ai/dsh-agent-preset")
        .map((entry) => (entry.config as Record<string, unknown>).id)
        .sort();
      assert.deepEqual(presetIds, Object.values(DSH_PRESET_ID_BY_AGENT).sort());
    }
  });

  it("passes template validation cleanly across all 9 platforms and 63 English stack-agnostic template files (R1, R4, R8, R16)", () => {
    const result = validateHarness({
      rootDir: PACKAGE_ROOT,
      mode: "template",
    });

    assert.equal(result.valid, true, formatValidationReport(result));
    assert.equal(result.issues.length, 0);
    assert.equal(result.summary.mode, "template");
    assert.deepEqual(result.summary.checkedPlatforms, AGENT_PLATFORMS);
    assert.equal(result.summary.checkedFiles, 63);

    const summary = assertValidHarness({
      rootDir: PACKAGE_ROOT,
      mode: "template",
    });
    assert.equal(summary.errorCount, 0);
    assert.deepEqual(summary.checkedPlatforms, AGENT_PLATFORMS);
  });

  it("rejects dot-prefixed dirs across all 9 platforms, skills dirs, stack coupling in new platform templates, missing placeholders, and non-English prose in template mode (R4, R15, R16)", () => {
    const fixture = createValidTemplateFixture();
    try {
      fs.mkdirSync(path.join(fixture, ".gemini"), { recursive: true });
      fs.mkdirSync(path.join(fixture, ".cursor"), { recursive: true });
      fs.mkdirSync(path.join(fixture, "opencode/skills"), { recursive: true });
      writeFixtureFile(
        fixture,
        "dsh/package.json",
        JSON.stringify(
          {
            name: "@repo/dsh-coupled",
            dsh: { bundle: { patch: "./cordis.patch.yml" } },
          },
          null,
          2,
        ),
      );
      writeFixtureFile(
        fixture,
        "cursor/rules/sdd-leader.mdc",
        `${readFixtureFile(fixture, "cursor/rules/sdd-leader.mdc")}\nReglas del proyecto en español.\n`,
      );
      writeFixtureFile(
        fixture,
        "docs/architecture.md",
        `# Architecture\n\n## Structure\n\nPlain text.\n\n## Principles\n\nRule.\n\n## What Not To Do\n\nNone.\n`,
      );

      const result = validateHarness({ rootDir: fixture, mode: "template" });
      assert.equal(result.valid, false);

      const codes = new Set(result.issues.map((issue) => issue.code));
      assert.equal(codes.has("TEMPLATE_FORBIDDEN_DOT_DIR"), true);
      assert.equal(codes.has("TEMPLATE_FORBIDDEN_SKILLS_DIR"), true);
      assert.equal(codes.has("TEMPLATE_STACK_COUPLED_CONTENT"), true);
      assert.equal(codes.has("TEMPLATE_MISSING_PLACEHOLDER"), true);
      assert.equal(codes.has("NON_ENGLISH_CONTENT"), true);

      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "TEMPLATE_FORBIDDEN_DOT_DIR" &&
            issue.filePath === ".gemini",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "TEMPLATE_FORBIDDEN_DOT_DIR" &&
            issue.filePath === ".cursor",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "TEMPLATE_STACK_COUPLED_CONTENT" &&
            issue.filePath === "dsh/package.json",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "NON_ENGLISH_CONTENT" &&
            issue.filePath === "cursor/rules/sdd-leader.mdc" &&
            (issue.line ?? 0) > 1,
        ),
      );

      assert.throws(
        () => assertValidHarness({ rootDir: fixture, mode: "template" }),
        (error: unknown) => {
          assert.ok(error instanceof HarnessValidationError);
          assert.equal(error.result.valid, false);
          return true;
        },
      );
    } finally {
      removeTempDir(fixture);
    }
  });

  it("reports missing required entry/platform files in template mode and validates options strictly (R2, R16, R18)", () => {
    const fixture = createValidTemplateFixture();
    try {
      fs.unlinkSync(path.join(fixture, "GEMINI.md"));
      fs.unlinkSync(path.join(fixture, "CHECKPOINTS.md"));
      writeFixtureFile(fixture, "specs/README.md", "   \n");

      const result = validateHarness({ rootDir: fixture, mode: "template" });
      assert.equal(result.valid, false);
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "HARNESS_MISSING_PATH" &&
            issue.filePath === "GEMINI.md",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "HARNESS_MISSING_PATH" &&
            issue.filePath === "CHECKPOINTS.md",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "HARNESS_EMPTY_FILE" &&
            issue.filePath === "specs/README.md",
        ),
      );

      assert.throws(
        () =>
          validateHarness({
            rootDir: "",
            mode: "template",
          }),
        TypeError,
      );
      assert.throws(
        () =>
          validateHarness({
            rootDir: fixture,
            mode: "template",
            platforms: ["claude"],
          }),
        TypeError,
      );
    } finally {
      removeTempDir(fixture);
    }
  });
});
