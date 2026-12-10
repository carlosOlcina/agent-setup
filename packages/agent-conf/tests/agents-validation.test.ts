import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { formatValidationReport, validateHarness } from "@repo/agent-conf";
import {
  createTempDir,
  createValidProjectFixture,
  createValidTemplateFixture,
  mutateFixtureFile,
  normalizeTestLineEndings,
  PACKAGE_ROOT,
  readFixtureFile,
  removeTempDir,
  replaceFixtureText,
  snapshotDirectoryTree,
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
      mutateFixtureFile(brokenDir, ".dsh/cordis.patch.yml", [
        { search: "default: leader", replacement: "default: implementer" },
      ]);
      // 4. Antigravity/.agents rule wrong trigger + non-exclusive mainAgent
      mutateFixtureFile(brokenDir, ".agents/rules/sdd-leader.md", [
        { search: "trigger: always_on", replacement: "trigger: manual" },
      ]);
      mutateFixtureFile(brokenDir, ".agents/agents/commiter.md", [
        { search: "mainAgent: false", replacement: "mainAgent: true" },
      ]);
      // 5. Cursor rule alwaysApply: false
      mutateFixtureFile(brokenDir, ".cursor/rules/sdd-leader.mdc", [
        { search: "alwaysApply: true", replacement: "alwaysApply: false" },
      ]);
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
      mutateFixtureFile(projectDir, ".opencode/agents/leader.md", [
        { search: "mode: primary", replacement: "mode: subagent\ntools: all" },
        { search: "resource: commiter", replacement: "resource: other_agent" },
      ]);
      // 2. spec_author allowing shell and skill
      mutateFixtureFile(projectDir, ".opencode/agents/spec_author.md", [
        {
          search: '  - action: shell\n    resource: "*"\n    effect: deny\n',
          replacement: "",
        },
        {
          search: '  - action: skill\n    resource: "*"\n    effect: deny',
          replacement:
            '  - action: skill\n    resource: "*"\n    effect: allow',
        },
      ]);
      // 3. implementer omitting subagent deny
      mutateFixtureFile(projectDir, ".opencode/agents/implementer.md", [
        {
          search: '  - action: subagent\n    resource: "*"\n    effect: deny\n',
          replacement: "",
        },
      ]);
      // 4. reviewer allowing wildcard edit outside progress/review_*.md
      mutateFixtureFile(projectDir, ".opencode/agents/reviewer.md", [
        {
          search: 'resource: "progress/review_*.md"',
          replacement: 'resource: "src/**"',
        },
      ]);
      // 5. commiter with deprecated V1 key `maxSteps` and allowing edit outside progress/pr_*.md
      mutateFixtureFile(projectDir, ".opencode/agents/commiter.md", [
        {
          search: "mode: subagent",
          replacement: "mode: subagent\nmaxSteps: 10",
        },
        {
          search: 'resource: "progress/pr_*.md"',
          replacement: 'resource: "*"',
        },
      ]);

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

      mutateFixtureFile(projectDir, ".dsh/cordis.patch.yml", [
        // Non-hyphenated preset ID
        { search: "id: spec-author", replacement: "id: spec_author" },
        // Remove subagent-control from leader
        {
          search: '      - name: "@deepseek-ai/dsh-tool-subagent-control"\n',
          replacement: "",
        },
        // Add forbidden skill plugin + subagent tool to implementer
        {
          search: "  - id: preset-reviewer",
          replacement:
            '      - name: "@deepseek-ai/dsh-tool-subagent"\n      - name: "@deepseek-ai/dsh-skill-filesystem"\n\n  - id: preset-reviewer',
        },
        // Enable edit: true on reviewer fs plugin
        {
          search:
            '      - name: "@deepseek-ai/dsh-tool-fs"\n        config:\n          edit: false',
          replacement:
            '      - name: "@deepseek-ai/dsh-tool-fs"\n        config:\n          edit: true',
        },
      ]);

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
      mutateFixtureFile(projectDir, ".agents/agents/spec_author.md", [
        {
          search: "  - replace_file_content",
          replacement: "  - replace_file_content\n  - run_command",
        },
      ]);
      mutateFixtureFile(projectDir, ".agents/agents/implementer.md", [
        {
          search: "  - manage_task",
          replacement: "  - manage_task\n  - invoke_subagent",
        },
      ]);
      // Claude Code: leader subset, implementer missing disallowedTools: Agent
      mutateFixtureFile(projectDir, ".claude/agents/leader.md", [
        {
          search: "Agent(spec_author, implementer, reviewer, commiter)",
          replacement: "Agent(spec_author, implementer)",
        },
      ]);
      mutateFixtureFile(projectDir, ".claude/agents/implementer.md", [
        { search: "disallowedTools: Agent", replacement: "tools: Read, Write" },
      ]);
      // Codex: spec_author shell_tool = true
      mutateFixtureFile(projectDir, ".codex/agents/spec_author.toml", [
        { search: "shell_tool = false", replacement: "shell_tool = true" },
      ]);
      // Gemini CLI: spec_author with run_shell_command, reviewer with replace
      mutateFixtureFile(projectDir, ".gemini/agents/spec_author.md", [
        {
          search: "  - replace",
          replacement: "  - replace\n  - run_shell_command",
        },
      ]);
      mutateFixtureFile(projectDir, ".gemini/agents/reviewer.md", [
        {
          search: "  - write_file",
          replacement: "  - write_file\n  - replace",
        },
      ]);
      // Junie: spec_author with Bash in tools, commiter missing Edit in disallowedTools
      mutateFixtureFile(projectDir, ".junie/agents/spec_author.md", [
        { search: "  - Edit", replacement: "  - Edit\n  - Bash" },
      ]);
      mutateFixtureFile(projectDir, ".junie/agents/commiter.md", [
        { search: "disallowedTools:\n  - Edit\n", replacement: "" },
      ]);
      // Cursor: readonly: true forbidden
      mutateFixtureFile(projectDir, ".cursor/agents/reviewer.md", [
        {
          search: "model: inherit",
          replacement: "model: inherit\nreadonly: true",
        },
      ]);
      // GitHub Copilot: user-invocable: false, spec_author with execute, reviewer with edit
      mutateFixtureFile(projectDir, ".github/agents/leader.agent.md", [
        {
          search: "user-invocable: true",
          replacement: "user-invocable: false",
        },
        { search: "  - agent\n", replacement: "" },
      ]);
      mutateFixtureFile(projectDir, ".github/agents/spec_author.agent.md", [
        { search: "  - edit", replacement: "  - edit\n  - execute" },
      ]);
      mutateFixtureFile(projectDir, ".github/agents/reviewer.agent.md", [
        { search: "  - execute", replacement: "  - execute\n  - edit" },
      ]);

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
      mutateFixtureFile(projectDir, ".github/agents/reviewer.agent.md", [
        {
          search: "Automated strict reviewer.",
          replacement: "Revisor automático estricto.",
        },
      ]);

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
      mutateFixtureFile(projectDir, ".codex/agents/commiter.toml", [
        { search: "## Process", replacement: "## Alternate Process" },
      ]);
      mutateFixtureFile(projectDir, ".github/agents/implementer.agent.md", [
        {
          search: "done -> progress/impl_<name>.md",
          replacement: "finished -> progress/out.md",
        },
      ]);
      mutateFixtureFile(projectDir, ".dsh/cordis.patch.yml", [
        {
          search: "# Reviewer Agent",
          replacement: "# Alternate Reviewer Title",
        },
      ]);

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

describe("fixture line-ending normalization and CRLF/LF regression coverage", () => {
  it("normalizes CRLF and CR line endings in readFixtureFile while preserving verbatim line endings in writeFixtureFile and snapshotDirectoryTree (R1, R2)", () => {
    const tempDir = createTempDir("agent-conf-eol-helpers-");
    try {
      const crlfText = "line1\r\nline2\r\nline3\r\n";
      const lfText = "line1\nline2\nline3\n";
      const crText = "line1\rline2\rline3\r";

      writeFixtureFile(tempDir, "crlf.md", crlfText);
      writeFixtureFile(tempDir, "lf.md", lfText);
      writeFixtureFile(tempDir, "cr.md", crText);

      assert.equal(
        fs.readFileSync(path.join(tempDir, "crlf.md"), "utf8"),
        crlfText,
      );
      assert.equal(
        fs.readFileSync(path.join(tempDir, "lf.md"), "utf8"),
        lfText,
      );
      assert.equal(
        fs.readFileSync(path.join(tempDir, "cr.md"), "utf8"),
        crText,
      );

      const snapshot = snapshotDirectoryTree(tempDir);
      assert.equal(snapshot.get("crlf.md"), crlfText);
      assert.equal(snapshot.get("lf.md"), lfText);
      assert.equal(snapshot.get("cr.md"), crText);

      assert.equal(readFixtureFile(tempDir, "crlf.md"), lfText);
      assert.equal(readFixtureFile(tempDir, "lf.md"), lfText);
      assert.equal(readFixtureFile(tempDir, "cr.md"), lfText);
      assert.equal(normalizeTestLineEndings("a\r\nb\rc\nd"), "a\nb\nc\nd");
    } finally {
      removeTempDir(tempDir);
    }
  });

  it("executes checked replacements in replaceFixtureText and mutateFixtureFile across LF, CRLF, and CR inputs and throws explicit Errors on empty, missing, or no-op targets (R3, R4)", () => {
    assert.equal(
      replaceFixtureText(
        "first\r\nsecond\r\nthird\r\n",
        "first\nsecond",
        "alpha\nbeta",
      ),
      "alpha\nbeta\nthird\n",
    );
    assert.equal(
      replaceFixtureText(
        "first\nsecond\nthird\n",
        "first\r\nsecond",
        "alpha\r\nbeta",
      ),
      "alpha\nbeta\nthird\n",
    );
    assert.equal(
      replaceFixtureText(
        "first\rsecond\rthird",
        "first\nsecond",
        "alpha\nbeta",
      ),
      "alpha\nbeta\nthird",
    );
    assert.equal(
      replaceFixtureText(
        "key: old\r\n",
        "key: old",
        "$schema: https://example.com/$1",
      ),
      "$schema: https://example.com/$1\n",
    );

    assert.throws(
      () => replaceFixtureText("line1\nline2\n", "", "replacement"),
      /empty/i,
    );
    assert.throws(
      () =>
        replaceFixtureText("line1\r\nline2\r\n", "line1\nmissing", "changed"),
      /not found/i,
    );
    assert.throws(
      () =>
        replaceFixtureText(
          "line1\r\nline3\r\n",
          "line1\nline2",
          "line1\nchanged",
        ),
      /not found/i,
    );

    const tempDir = createTempDir("agent-conf-eol-mutate-");
    try {
      writeFixtureFile(tempDir, "raw-crlf.yml", "a:\r\n  b: 1\r\n  c: 2\r\n");
      mutateFixtureFile(tempDir, "raw-crlf.yml", [
        { search: "  b: 1\n  c: 2", replacement: "  b: 9\n  c: 2" },
      ]);
      assert.equal(
        readFixtureFile(tempDir, "raw-crlf.yml"),
        "a:\n  b: 9\n  c: 2\n",
      );

      writeFixtureFile(tempDir, "raw-lf.yml", "a:\n  b: 1\n  c: 2\n");
      mutateFixtureFile(tempDir, "raw-lf.yml", [
        { search: "  b: 1\r\n  c: 2", replacement: "  b: 7\r\n  c: 2" },
      ]);
      assert.equal(
        readFixtureFile(tempDir, "raw-lf.yml"),
        "a:\n  b: 7\n  c: 2\n",
      );

      assert.throws(
        () => mutateFixtureFile(tempDir, "raw-crlf.yml", []),
        /at least one replacement/i,
      );
      assert.throws(
        () =>
          mutateFixtureFile(tempDir, "raw-crlf.yml", [
            { search: "", replacement: "x" },
          ]),
        /raw-crlf\.yml/,
      );

      writeFixtureFile(tempDir, "guard.txt", "alpha\r\nbeta\r\n");
      assert.throws(
        () =>
          mutateFixtureFile(tempDir, "guard.txt", [
            { search: "alpha", replacement: "omega" },
            { search: "missing\ntarget", replacement: "gamma" },
          ]),
        /guard\.txt/,
      );
      assert.equal(
        fs.readFileSync(path.join(tempDir, "guard.txt"), "utf8"),
        "alpha\r\nbeta\r\n",
      );
    } finally {
      removeTempDir(tempDir);
    }
  });

  it("produces identical validateHarness pass and role-tool failure results on explicit CRLF and LF disk fixtures for OpenCode V2, DSH, Junie, and GitHub Copilot (R2, R6, R8)", () => {
    const issuesByMode: Record<"crlf" | "lf", readonly string[]> = {
      crlf: [],
      lf: [],
    };
    const targetPaths = [
      ".opencode/agents/spec_author.md",
      ".opencode/agents/implementer.md",
      ".dsh/cordis.patch.yml",
      ".junie/agents/commiter.md",
      ".github/agents/leader.agent.md",
    ] as const;

    for (const eolMode of ["crlf", "lf"] as const) {
      const projectDir = createValidProjectFixture({
        stack: "python",
        platforms: ["opencode", "dsh", "junie", "github"],
      });
      try {
        const initialTree = snapshotDirectoryTree(projectDir);
        for (const [entryPath, content] of initialTree.entries()) {
          if (entryPath.endsWith("/")) {
            continue;
          }
          const lfNormalized = normalizeTestLineEndings(content);
          const encoded =
            eolMode === "crlf"
              ? lfNormalized.replace(/\n/g, "\r\n")
              : lfNormalized;
          writeFixtureFile(projectDir, entryPath, encoded);
        }

        const beforeValidSnapshot = snapshotDirectoryTree(projectDir);
        for (const targetPath of targetPaths) {
          const diskContent = beforeValidSnapshot.get(targetPath);
          assert.ok(diskContent !== undefined);
          if (eolMode === "crlf") {
            assert.equal(diskContent.includes("\r\n"), true);
          } else {
            assert.equal(diskContent.includes("\r"), false);
          }
        }

        const validRes = validateHarness({
          rootDir: projectDir,
          mode: "project",
        });
        assert.equal(
          validRes.valid,
          true,
          `Expected ${eolMode} fixture to pass:\n${formatValidationReport(validRes)}`,
        );
        assert.equal(validRes.issues.length, 0);
        assert.deepEqual(
          snapshotDirectoryTree(projectDir),
          beforeValidSnapshot,
        );

        mutateFixtureFile(projectDir, ".opencode/agents/spec_author.md", [
          {
            search: '  - action: shell\n    resource: "*"\n    effect: deny\n',
            replacement: "",
          },
        ]);
        mutateFixtureFile(projectDir, ".opencode/agents/implementer.md", [
          {
            search:
              '  - action: subagent\n    resource: "*"\n    effect: deny\n',
            replacement: "",
          },
        ]);
        mutateFixtureFile(projectDir, ".dsh/cordis.patch.yml", [
          {
            search: '      - name: "@deepseek-ai/dsh-tool-subagent-control"\n',
            replacement: "",
          },
          {
            search: "  - id: preset-reviewer",
            replacement:
              '      - name: "@deepseek-ai/dsh-tool-subagent"\n\n  - id: preset-reviewer',
          },
          {
            search:
              '      - name: "@deepseek-ai/dsh-tool-fs"\n        config:\n          edit: false',
            replacement:
              '      - name: "@deepseek-ai/dsh-tool-fs"\n        config:\n          edit: true',
          },
        ]);
        mutateFixtureFile(projectDir, ".junie/agents/commiter.md", [
          {
            search: "disallowedTools:\n  - Edit\n",
            replacement: "",
          },
        ]);
        mutateFixtureFile(projectDir, ".github/agents/leader.agent.md", [
          {
            search: "  - execute\n  - agent\n",
            replacement: "  - execute\n",
          },
        ]);

        const beforeInvalidSnapshot = snapshotDirectoryTree(projectDir);
        const invalidRes = validateHarness({
          rootDir: projectDir,
          mode: "project",
        });
        assert.equal(invalidRes.valid, false);
        assert.deepEqual(
          snapshotDirectoryTree(projectDir),
          beforeInvalidSnapshot,
        );

        for (const expectedFile of targetPaths) {
          assert.ok(
            invalidRes.issues.some(
              (issue) =>
                issue.code === "AGENT_ROLE_TOOL_VIOLATION" &&
                issue.filePath === expectedFile,
            ),
            `Expected AGENT_ROLE_TOOL_VIOLATION for ${expectedFile} on ${eolMode} fixture`,
          );
        }

        const dshViolations = invalidRes.issues.filter(
          (issue) =>
            issue.code === "AGENT_ROLE_TOOL_VIOLATION" &&
            issue.filePath === ".dsh/cordis.patch.yml",
        );
        assert.ok(dshViolations.length >= 3);

        issuesByMode[eolMode] = invalidRes.issues
          .map(
            (issue) =>
              `${issue.code}|${issue.filePath}|${String(issue.line ?? "")}|${issue.message}`,
          )
          .sort();
      } finally {
        removeTempDir(projectDir);
      }
    }

    assert.deepEqual(issuesByMode.crlf, issuesByMode.lf);
  });
});
