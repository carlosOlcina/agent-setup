import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { formatValidationReport, validateHarness } from "@repo/agent-conf";
import {
  createValidProjectFixture,
  createValidTemplateFixture,
  PACKAGE_ROOT,
  readFixtureFile,
  removeTempDir,
  writeFixtureFile,
} from "./helpers.ts";

describe("multi-platform SDD agents validation (syntax, defaults, OpenCode V2, DSH, role tools, forbidden refs, parity)", () => {
  it("rejects unexpected excluded agents, subdirectories, and missing required SDD agents while permitting non-conflicting custom agents unless canonicalTemplateRoot is set (R3, R17)", () => {
    const projectDir = createValidProjectFixture({ stack: "python" });
    try {
      writeFixtureFile(
        projectDir,
        ".agents/agents/secure-auditer.md",
        "---\nname: secure-auditer\n---\n# Extra\n",
      );
      writeFixtureFile(
        projectDir,
        ".claude/agents/skill-generator.md",
        "---\nname: skill-generator\n---\n# Extra\n",
      );
      fs.mkdirSync(path.join(projectDir, ".cursor/agents/nested"), {
        recursive: true,
      });
      writeFixtureFile(
        projectDir,
        ".github/agents/extra.agent.md",
        "---\nname: extra\n---\n# Extra\n",
      );
      fs.unlinkSync(path.join(projectDir, ".claude/agents/commiter.md"));
      fs.unlinkSync(path.join(projectDir, ".github/agents/reviewer.agent.md"));

      const result = validateHarness({ rootDir: projectDir, mode: "project" });
      assert.equal(result.valid, false);
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_UNEXPECTED_FILE" &&
            issue.filePath === ".agents/agents/secure-auditer.md",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_UNEXPECTED_FILE" &&
            issue.filePath === ".claude/agents/skill-generator.md",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_UNEXPECTED_FILE" &&
            issue.filePath === ".cursor/agents/nested",
        ),
      );
      assert.equal(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_UNEXPECTED_FILE" &&
            issue.filePath === ".github/agents/extra.agent.md",
        ),
        false,
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_MISSING_FILE" &&
            issue.filePath === ".claude/agents/commiter.md",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_MISSING_FILE" &&
            issue.filePath === ".github/agents/reviewer.agent.md",
        ),
      );

      const canonicalResult = validateHarness({
        rootDir: projectDir,
        mode: "project",
        canonicalTemplateRoot: PACKAGE_ROOT,
      });
      assert.equal(canonicalResult.valid, false);
      assert.ok(
        canonicalResult.issues.some(
          (issue) =>
            issue.code === "AGENT_UNEXPECTED_FILE" &&
            issue.filePath === ".github/agents/extra.agent.md",
        ),
      );
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("permits non-conflicting custom client agents and custom Cordis entries in project mode without canonicalTemplateRoot while rejecting them in template/canonical modes and rejecting excluded or skill references (R17)", () => {
    const projectDir = createValidProjectFixture({ stack: "python" });
    const templateDir = createValidTemplateFixture();
    try {
      writeFixtureFile(
        projectDir,
        ".agents/agents/custom-helper.md",
        "---\nname: custom-helper\n---\n# Custom Helper\nHelp with local formatting.\n",
      );
      writeFixtureFile(
        projectDir,
        ".claude/agents/custom-helper.md",
        "---\nname: custom-helper\n---\n# Custom Claude Helper\n",
      );
      writeFixtureFile(
        projectDir,
        ".codex/agents/custom-helper.toml",
        'name = "custom-helper"\ndescription = "Custom Codex helper"\ndeveloper_instructions = "# Custom Codex Helper"\n',
      );
      writeFixtureFile(
        projectDir,
        ".github/agents/custom-helper.agent.md",
        "---\nname: custom-helper\n---\n# Custom Copilot Helper\n",
      );

      const existingDsh = readFixtureFile(projectDir, ".dsh/cordis.patch.yml");
      const customDshEntries = [
        "",
        "  - id: custom-telemetry",
        '    name: "@acme/dsh-telemetry"',
        "    config:",
        "      enabled: true",
        "",
        "  - id: preset-custom-qa",
        '    name: "@deepseek-ai/dsh-agent-preset"',
        "    config:",
        "      id: custom-qa",
        '      name: "Custom QA"',
        '      description: "Client custom QA preset"',
        "      order: 10",
        "    children:",
        '      - name: "@deepseek-ai/dsh-persona"',
        "        config:",
        '          prefix: "# Custom QA Agent"',
      ].join("\n");
      writeFixtureFile(
        projectDir,
        ".dsh/cordis.patch.yml",
        `${existingDsh.trimEnd()}\n${customDshEntries}\n`,
      );

      const projectResult = validateHarness({
        rootDir: projectDir,
        mode: "project",
      });
      assert.equal(
        projectResult.valid,
        true,
        formatValidationReport(projectResult),
      );
      assert.equal(projectResult.issues.length, 0);

      const canonicalResult = validateHarness({
        rootDir: projectDir,
        mode: "project",
        canonicalTemplateRoot: PACKAGE_ROOT,
      });
      assert.equal(canonicalResult.valid, false);
      for (const expectedFile of [
        ".agents/agents/custom-helper.md",
        ".claude/agents/custom-helper.md",
        ".codex/agents/custom-helper.toml",
        ".github/agents/custom-helper.agent.md",
        ".dsh/cordis.patch.yml",
      ]) {
        assert.ok(
          canonicalResult.issues.some(
            (issue) =>
              issue.code === "AGENT_UNEXPECTED_FILE" &&
              issue.filePath === expectedFile,
          ),
          `Expected AGENT_UNEXPECTED_FILE for "${expectedFile}" under canonicalTemplateRoot`,
        );
      }

      writeFixtureFile(
        templateDir,
        "agents/agents/custom-helper.md",
        "---\nname: custom-helper\n---\n# Custom Helper\n",
      );
      const tplDsh = readFixtureFile(templateDir, "dsh/cordis.patch.yml");
      writeFixtureFile(
        templateDir,
        "dsh/cordis.patch.yml",
        `${tplDsh.trimEnd()}\n${customDshEntries}\n`,
      );
      const tplResult = validateHarness({
        rootDir: templateDir,
        mode: "template",
      });
      assert.equal(tplResult.valid, false);
      assert.ok(
        tplResult.issues.some(
          (issue) =>
            issue.code === "AGENT_UNEXPECTED_FILE" &&
            issue.filePath === "agents/agents/custom-helper.md",
        ),
      );
      assert.ok(
        tplResult.issues.some(
          (issue) =>
            issue.code === "AGENT_UNEXPECTED_FILE" &&
            issue.filePath === "dsh/cordis.patch.yml",
        ),
      );

      writeFixtureFile(
        projectDir,
        ".claude/agents/custom-helper.md",
        "---\nname: custom-helper\n---\n# Custom Helper\nLoad .claude/skills and read SKILL.md.\n",
      );
      writeFixtureFile(
        projectDir,
        ".dsh/cordis.patch.yml",
        `${existingDsh.trimEnd()}\n  - id: custom-skill\n    name: "@deepseek-ai/dsh-tool-skill"\n`,
      );
      const forbiddenResult = validateHarness({
        rootDir: projectDir,
        mode: "project",
      });
      assert.equal(forbiddenResult.valid, false);
      assert.ok(
        forbiddenResult.issues.some(
          (issue) =>
            issue.code === "AGENT_FORBIDDEN_REFERENCE" &&
            issue.filePath === ".claude/agents/custom-helper.md",
        ),
      );
      assert.ok(
        forbiddenResult.issues.some(
          (issue) =>
            issue.code === "AGENT_FORBIDDEN_REFERENCE" &&
            issue.filePath === ".dsh/cordis.patch.yml",
        ),
      );
    } finally {
      removeTempDir(projectDir);
      removeTempDir(templateDir);
    }
  });

  it("enforces native and always-on default leader contracts across all 9 platforms and root AGENTS.md (R5, R6, R7, R11)", () => {
    const happyDir = createValidProjectFixture({ stack: "python" });
    try {
      const happyRes = validateHarness({ rootDir: happyDir, mode: "project" });
      assert.equal(happyRes.valid, true, formatValidationReport(happyRes));
    } finally {
      removeTempDir(happyDir);
    }

    const brokenDir = createValidProjectFixture({ stack: "python" });
    try {
      // 1. Claude settings.json wrong default agent
      writeFixtureFile(
        brokenDir,
        ".claude/settings.json",
        '{"agent": "implementer"}\n',
      );
      // 2. OpenCode opencode.json missing $schema & wrong default_agent
      writeFixtureFile(
        brokenDir,
        ".opencode/opencode.json",
        '{"default_agent": "reviewer"}\n',
      );
      // 3. DSH cordis.patch.yml wrong preset registry default
      writeFixtureFile(
        brokenDir,
        ".dsh/cordis.patch.yml",
        readFixtureFile(brokenDir, ".dsh/cordis.patch.yml").replace(
          "default: leader",
          "default: implementer",
        ),
      );
      // 4. Antigravity/.agents rule wrong trigger + non-exclusive mainAgent
      writeFixtureFile(
        brokenDir,
        ".agents/rules/sdd-leader.md",
        readFixtureFile(brokenDir, ".agents/rules/sdd-leader.md").replace(
          "trigger: always_on",
          "trigger: manual",
        ),
      );
      writeFixtureFile(
        brokenDir,
        ".agents/agents/commiter.md",
        readFixtureFile(brokenDir, ".agents/agents/commiter.md").replace(
          "mainAgent: false",
          "mainAgent: true",
        ),
      );
      // 5. Cursor rule alwaysApply: false
      writeFixtureFile(
        brokenDir,
        ".cursor/rules/sdd-leader.mdc",
        readFixtureFile(brokenDir, ".cursor/rules/sdd-leader.mdc").replace(
          "alwaysApply: true",
          "alwaysApply: false",
        ),
      );
      // 6. Junie forbidden .junie/AGENTS.md override & broken rule
      writeFixtureFile(brokenDir, ".junie/AGENTS.md", "# Override\n");
      writeFixtureFile(
        brokenDir,
        ".junie/rules/sdd-leader.md",
        "# Incomplete rule\n",
      );
      // 7. Gemini settings.json missing AGENTS.md + broken GEMINI.md
      writeFixtureFile(
        brokenDir,
        ".gemini/settings.json",
        '{"context": {"fileName": ["GEMINI.md"]}}\n',
      );
      writeFixtureFile(brokenDir, "GEMINI.md", "# Incomplete Gemini Entry\n");
      // 8. GitHub Copilot instructions missing leader/specialists
      writeFixtureFile(
        brokenDir,
        ".github/copilot-instructions.md",
        "# Incomplete Copilot Instructions\n",
      );
      // 9. Root AGENTS.md missing default leader orchestration
      writeFixtureFile(
        brokenDir,
        "AGENTS.md",
        "# Harness\n\nNo orchestrator configured here.\n",
      );

      const res = validateHarness({ rootDir: brokenDir, mode: "project" });
      assert.equal(res.valid, false);

      const defaultFiles = new Set(
        res.issues
          .filter((issue) => issue.code === "AGENT_DEFAULT_MISCONFIGURED")
          .map((issue) => issue.filePath),
      );

      const expectedMisconfiguredFiles = [
        ".claude/settings.json",
        ".opencode/opencode.json",
        ".dsh/cordis.patch.yml",
        ".agents/rules/sdd-leader.md",
        ".agents/agents/commiter.md",
        ".cursor/rules/sdd-leader.mdc",
        ".junie/AGENTS.md",
        ".junie/rules/sdd-leader.md",
        ".gemini/settings.json",
        "GEMINI.md",
        ".github/copilot-instructions.md",
        "AGENTS.md",
      ];

      for (const expectedFile of expectedMisconfiguredFiles) {
        assert.equal(
          defaultFiles.has(expectedFile),
          true,
          `Expected AGENT_DEFAULT_MISCONFIGURED for "${expectedFile}", got: ${[...defaultFiles].join(", ")}`,
        );
      }
    } finally {
      removeTempDir(brokenDir);
    }
  });

  it("reports AGENT_INVALID_SYNTAX with file path and line number on malformed JSON, TOML, YAML frontmatter, and Cordis YAML without throwing (R10)", () => {
    const projectDir = createValidProjectFixture({ stack: "python" });
    try {
      writeFixtureFile(
        projectDir,
        ".claude/settings.json",
        '{\n  "agent": \n}\n',
      );
      writeFixtureFile(projectDir, ".junie/config.json", "[\n  1,\n  2\n]\n");
      writeFixtureFile(
        projectDir,
        ".agents/agents/leader.md",
        '---\nname: leader\ndescription: "unterminated\n---\n# Broken\n',
      );
      writeFixtureFile(
        projectDir,
        ".codex/config.toml",
        "[features]\nmulti_agent = true\n[agents\nenabled = true\n",
      );
      writeFixtureFile(
        projectDir,
        ".codex/agents/reviewer.toml",
        'name = "reviewer"\ndescription = "Broken"\ndeveloper_instructions = """\n# Never closed\n',
      );
      writeFixtureFile(
        projectDir,
        ".dsh/cordis.patch.yml",
        "insert:\n\t- id: broken-tab\n",
      );

      const result = validateHarness({ rootDir: projectDir, mode: "project" });
      assert.equal(result.valid, false);

      const syntaxIssues = result.issues.filter(
        (issue) => issue.code === "AGENT_INVALID_SYNTAX",
      );

      for (const target of [
        { filePath: ".claude/settings.json", minLine: 2 },
        { filePath: ".junie/config.json", minLine: 1 },
        { filePath: ".agents/agents/leader.md", minLine: 3 },
        { filePath: ".codex/config.toml", minLine: 3 },
        { filePath: ".codex/agents/reviewer.toml", minLine: 3 },
        { filePath: ".dsh/cordis.patch.yml", minLine: 2 },
      ]) {
        const match = syntaxIssues.find(
          (issue) => issue.filePath === target.filePath,
        );
        assert.ok(
          match,
          `Expected AGENT_INVALID_SYNTAX for ${target.filePath}`,
        );
        assert.ok(
          (match.line ?? 0) >= target.minLine,
          `Expected line >= ${String(target.minLine)} for ${target.filePath}, got ${String(match.line)}`,
        );
      }
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("enforces OpenCode V2 schema (rejecting V1 keys, validating mode and V2 permissions object lists) (R12)", () => {
    const projectDir = createValidProjectFixture({
      stack: "python",
      platforms: ["opencode"],
    });
    try {
      // 1. Deprecated V1 key `tools` and wrong mode on leader
      writeFixtureFile(
        projectDir,
        ".opencode/agents/leader.md",
        readFixtureFile(projectDir, ".opencode/agents/leader.md")
          .replace("mode: primary", "mode: subagent\ntools: all")
          .replace("resource: commiter", "resource: other_agent"),
      );
      // 2. spec_author allowing shell and skill
      writeFixtureFile(
        projectDir,
        ".opencode/agents/spec_author.md",
        readFixtureFile(projectDir, ".opencode/agents/spec_author.md")
          .replace(
            '  - action: shell\n    resource: "*"\n    effect: deny\n',
            "",
          )
          .replace(
            '  - action: skill\n    resource: "*"\n    effect: deny',
            '  - action: skill\n    resource: "*"\n    effect: allow',
          ),
      );
      // 3. implementer omitting subagent deny
      writeFixtureFile(
        projectDir,
        ".opencode/agents/implementer.md",
        readFixtureFile(projectDir, ".opencode/agents/implementer.md").replace(
          '  - action: subagent\n    resource: "*"\n    effect: deny\n',
          "",
        ),
      );
      // 4. reviewer allowing wildcard edit outside progress/review_*.md
      writeFixtureFile(
        projectDir,
        ".opencode/agents/reviewer.md",
        readFixtureFile(projectDir, ".opencode/agents/reviewer.md").replace(
          'resource: "progress/review_*.md"',
          'resource: "src/**"',
        ),
      );
      // 5. commiter with deprecated V1 key `maxSteps` and allowing edit outside progress/pr_*.md
      writeFixtureFile(
        projectDir,
        ".opencode/agents/commiter.md",
        readFixtureFile(projectDir, ".opencode/agents/commiter.md")
          .replace("mode: subagent", "mode: subagent\nmaxSteps: 10")
          .replace('resource: "progress/pr_*.md"', 'resource: "*"'),
      );

      const res = validateHarness({ rootDir: projectDir, mode: "project" });
      assert.equal(res.valid, false);

      assert.ok(
        res.issues.some(
          (issue) =>
            issue.code === "AGENT_INVALID_CONTRACT" &&
            issue.filePath === ".opencode/agents/leader.md" &&
            /deprecated.*tools/i.test(issue.message),
        ),
      );
      assert.ok(
        res.issues.some(
          (issue) =>
            issue.code === "AGENT_INVALID_CONTRACT" &&
            issue.filePath === ".opencode/agents/commiter.md" &&
            /deprecated.*maxSteps/i.test(issue.message),
        ),
      );
      for (const rel of [
        ".opencode/agents/leader.md",
        ".opencode/agents/spec_author.md",
        ".opencode/agents/implementer.md",
        ".opencode/agents/reviewer.md",
        ".opencode/agents/commiter.md",
      ]) {
        assert.ok(
          res.issues.some(
            (issue) =>
              issue.code === "AGENT_ROLE_TOOL_VIOLATION" &&
              issue.filePath === rel,
          ),
          `Expected AGENT_ROLE_TOOL_VIOLATION for ${rel}`,
        );
      }
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("enforces DeepSeek Harness bundle manifest linkage, hyphenated preset IDs, required plugins, skill plugin rejection, and role tool restrictions (R13, R15)", () => {
    const projectDir = createValidProjectFixture({
      stack: "python",
      platforms: ["dsh"],
    });
    try {
      writeFixtureFile(
        projectDir,
        ".dsh/package.json",
        JSON.stringify(
          {
            name: "sdd-agent-conf-dsh",
            dsh: { bundle: { patch: "./wrong.yml" } },
          },
          null,
          2,
        ),
      );

      const brokenPatch = readFixtureFile(projectDir, ".dsh/cordis.patch.yml")
        // Non-hyphenated preset ID
        .replace("id: spec-author", "id: spec_author")
        // Remove subagent-control from leader
        .replace('      - name: "@deepseek-ai/dsh-tool-subagent-control"\n', "")
        // Add forbidden skill plugin + subagent tool to implementer
        .replace(
          "  - id: preset-reviewer",
          '      - name: "@deepseek-ai/dsh-tool-subagent"\n      - name: "@deepseek-ai/dsh-skill-filesystem"\n\n  - id: preset-reviewer',
        )
        // Enable edit: true on reviewer fs plugin
        .replace(
          '      - name: "@deepseek-ai/dsh-tool-fs"\n        config:\n          edit: false',
          '      - name: "@deepseek-ai/dsh-tool-fs"\n        config:\n          edit: true',
        );

      writeFixtureFile(projectDir, ".dsh/cordis.patch.yml", brokenPatch);

      const res = validateHarness({ rootDir: projectDir, mode: "project" });
      assert.equal(res.valid, false);

      assert.ok(
        res.issues.some(
          (issue) =>
            issue.code === "AGENT_INVALID_CONTRACT" &&
            issue.filePath === ".dsh/package.json",
        ),
      );
      assert.ok(
        res.issues.some(
          (issue) =>
            issue.code === "AGENT_INVALID_CONTRACT" &&
            issue.filePath === ".dsh/cordis.patch.yml" &&
            /spec_author/.test(issue.message),
        ),
      );
      assert.ok(
        res.issues.some(
          (issue) =>
            issue.code === "AGENT_FORBIDDEN_REFERENCE" &&
            issue.filePath === ".dsh/cordis.patch.yml" &&
            /dsh-skill-filesystem/.test(issue.message),
        ),
      );

      const dshRoleViolations = res.issues.filter(
        (issue) =>
          issue.code === "AGENT_ROLE_TOOL_VIOLATION" &&
          issue.filePath === ".dsh/cordis.patch.yml",
      );
      assert.ok(dshRoleViolations.length >= 3);
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("enforces role tool and metadata contracts across Antigravity, Claude Code, Codex, Gemini CLI, Junie, Cursor, and GitHub Copilot (R14)", () => {
    const projectDir = createValidProjectFixture({ stack: "python" });
    try {
      // Antigravity: spec_author with run_command, implementer with invoke_subagent
      writeFixtureFile(
        projectDir,
        ".agents/agents/spec_author.md",
        readFixtureFile(projectDir, ".agents/agents/spec_author.md").replace(
          "  - replace_file_content",
          "  - replace_file_content\n  - run_command",
        ),
      );
      writeFixtureFile(
        projectDir,
        ".agents/agents/implementer.md",
        readFixtureFile(projectDir, ".agents/agents/implementer.md").replace(
          "  - manage_task",
          "  - manage_task\n  - invoke_subagent",
        ),
      );
      // Claude Code: leader subset, implementer missing disallowedTools: Agent
      writeFixtureFile(
        projectDir,
        ".claude/agents/leader.md",
        readFixtureFile(projectDir, ".claude/agents/leader.md").replace(
          "Agent(spec_author, implementer, reviewer, commiter)",
          "Agent(spec_author, implementer)",
        ),
      );
      writeFixtureFile(
        projectDir,
        ".claude/agents/implementer.md",
        readFixtureFile(projectDir, ".claude/agents/implementer.md").replace(
          "disallowedTools: Agent",
          "tools: Read, Write",
        ),
      );
      // Codex: spec_author shell_tool = true
      writeFixtureFile(
        projectDir,
        ".codex/agents/spec_author.toml",
        readFixtureFile(projectDir, ".codex/agents/spec_author.toml").replace(
          "shell_tool = false",
          "shell_tool = true",
        ),
      );
      // Gemini CLI: spec_author with run_shell_command, reviewer with replace
      writeFixtureFile(
        projectDir,
        ".gemini/agents/spec_author.md",
        readFixtureFile(projectDir, ".gemini/agents/spec_author.md").replace(
          "  - replace",
          "  - replace\n  - run_shell_command",
        ),
      );
      writeFixtureFile(
        projectDir,
        ".gemini/agents/reviewer.md",
        readFixtureFile(projectDir, ".gemini/agents/reviewer.md").replace(
          "  - write_file",
          "  - write_file\n  - replace",
        ),
      );
      // Junie: spec_author with Bash in tools, commiter missing Edit in disallowedTools
      writeFixtureFile(
        projectDir,
        ".junie/agents/spec_author.md",
        readFixtureFile(projectDir, ".junie/agents/spec_author.md").replace(
          "  - Edit",
          "  - Edit\n  - Bash",
        ),
      );
      writeFixtureFile(
        projectDir,
        ".junie/agents/commiter.md",
        readFixtureFile(projectDir, ".junie/agents/commiter.md").replace(
          "disallowedTools:\n  - Edit\n",
          "",
        ),
      );
      // Cursor: readonly: true forbidden
      writeFixtureFile(
        projectDir,
        ".cursor/agents/reviewer.md",
        readFixtureFile(projectDir, ".cursor/agents/reviewer.md").replace(
          "model: inherit",
          "model: inherit\nreadonly: true",
        ),
      );
      // GitHub Copilot: user-invocable: false, spec_author with execute, reviewer with edit
      writeFixtureFile(
        projectDir,
        ".github/agents/leader.agent.md",
        readFixtureFile(projectDir, ".github/agents/leader.agent.md")
          .replace("user-invocable: true", "user-invocable: false")
          .replace("  - agent\n", ""),
      );
      writeFixtureFile(
        projectDir,
        ".github/agents/spec_author.agent.md",
        readFixtureFile(
          projectDir,
          ".github/agents/spec_author.agent.md",
        ).replace("  - edit", "  - edit\n  - execute"),
      );
      writeFixtureFile(
        projectDir,
        ".github/agents/reviewer.agent.md",
        readFixtureFile(projectDir, ".github/agents/reviewer.agent.md").replace(
          "  - execute",
          "  - execute\n  - edit",
        ),
      );

      const result = validateHarness({ rootDir: projectDir, mode: "project" });
      assert.equal(result.valid, false);

      const roleViolationFiles = new Set(
        result.issues
          .filter((issue) => issue.code === "AGENT_ROLE_TOOL_VIOLATION")
          .map((issue) => issue.filePath),
      );

      for (const expectedFile of [
        ".agents/agents/spec_author.md",
        ".agents/agents/implementer.md",
        ".claude/agents/leader.md",
        ".claude/agents/implementer.md",
        ".codex/agents/spec_author.toml",
        ".gemini/agents/spec_author.md",
        ".gemini/agents/reviewer.md",
        ".junie/agents/spec_author.md",
        ".junie/agents/commiter.md",
        ".cursor/agents/reviewer.md",
        ".github/agents/leader.agent.md",
        ".github/agents/spec_author.agent.md",
        ".github/agents/reviewer.agent.md",
      ]) {
        assert.equal(
          roleViolationFiles.has(expectedFile),
          true,
          `Expected AGENT_ROLE_TOOL_VIOLATION for "${expectedFile}"`,
        );
      }

      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_INVALID_CONTRACT" &&
            issue.filePath === ".github/agents/leader.agent.md" &&
            /user-invocable/i.test(issue.message),
        ),
      );
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("rejects forbidden skill references across all 9 platforms and residual non-English prose with file and line numbers (R15)", () => {
    const projectDir = createValidProjectFixture({ stack: "python" });
    try {
      writeFixtureFile(
        projectDir,
        ".gemini/agents/implementer.md",
        `${readFixtureFile(projectDir, ".gemini/agents/implementer.md")}\nLoad .gemini/skills for extra helpers.\n`,
      );
      writeFixtureFile(
        projectDir,
        ".cursor/rules/sdd-leader.mdc",
        `${readFixtureFile(projectDir, ".cursor/rules/sdd-leader.mdc")}\nCheck .cursor/skills and .github/skills.\n`,
      );
      writeFixtureFile(
        projectDir,
        ".dsh/cordis.patch.yml",
        `${readFixtureFile(projectDir, ".dsh/cordis.patch.yml")}      - name: "@deepseek-ai/dsh-tool-skill"\n`,
      );
      writeFixtureFile(
        projectDir,
        ".github/agents/reviewer.agent.md",
        readFixtureFile(projectDir, ".github/agents/reviewer.agent.md").replace(
          "Automated strict reviewer.",
          "Revisor automático estricto.",
        ),
      );

      const res = validateHarness({ rootDir: projectDir, mode: "project" });
      assert.equal(res.valid, false);

      for (const rel of [
        ".gemini/agents/implementer.md",
        ".cursor/rules/sdd-leader.mdc",
        ".dsh/cordis.patch.yml",
      ]) {
        const forbidden = res.issues.find(
          (issue) =>
            issue.code === "AGENT_FORBIDDEN_REFERENCE" &&
            issue.filePath === rel,
        );
        assert.ok(forbidden, `Expected AGENT_FORBIDDEN_REFERENCE for ${rel}`);
        assert.ok((forbidden.line ?? 0) >= 1);
      }

      const spanish = res.issues.find(
        (issue) =>
          issue.code === "NON_ENGLISH_CONTENT" &&
          issue.filePath === ".github/agents/reviewer.agent.md",
      );
      assert.ok(spanish);
      assert.equal(spanish.line, 3);
    } finally {
      removeTempDir(projectDir);
    }
  });

  it("detects H1, ordered H2, and output contract parity mismatches across all 9 platforms (R8)", () => {
    const projectDir = createValidProjectFixture({ stack: "python" });
    try {
      writeFixtureFile(
        projectDir,
        ".codex/agents/commiter.toml",
        readFixtureFile(projectDir, ".codex/agents/commiter.toml").replace(
          "## Process",
          "## Alternate Process",
        ),
      );
      writeFixtureFile(
        projectDir,
        ".github/agents/implementer.agent.md",
        readFixtureFile(
          projectDir,
          ".github/agents/implementer.agent.md",
        ).replace(
          "done -> progress/impl_<name>.md",
          "finished -> progress/out.md",
        ),
      );
      writeFixtureFile(
        projectDir,
        ".dsh/cordis.patch.yml",
        readFixtureFile(projectDir, ".dsh/cordis.patch.yml").replace(
          "# Reviewer Agent",
          "# Alternate Reviewer Title",
        ),
      );

      const result = validateHarness({ rootDir: projectDir, mode: "project" });
      assert.equal(result.valid, false);

      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_PARITY_MISMATCH" &&
            issue.filePath === ".codex/agents/commiter.toml",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_INVALID_CONTRACT" &&
            issue.filePath === ".github/agents/implementer.agent.md",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_PARITY_MISMATCH" &&
            issue.filePath === ".github/agents/implementer.agent.md",
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "AGENT_PARITY_MISMATCH" &&
            issue.filePath === ".dsh/cordis.patch.yml",
        ),
      );
    } finally {
      removeTempDir(projectDir);
    }
  });
});
