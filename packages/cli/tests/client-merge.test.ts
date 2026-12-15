import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  AGENT_PLATFORMS,
  addPlatforms,
  ConfigConflictError,
  initHarness,
  planHarnessInstallation,
  validateProjectHarness,
} from "@carlos-olcina/ia";
import {
  createTempDir,
  readFixtureFile,
  removeTempDir,
  snapshotDirectoryTree,
  writeFixtureFile,
} from "./helpers.ts";

function writeSamplePackageManifest(targetDir: string): void {
  writeFixtureFile(
    targetDir,
    "package.json",
    JSON.stringify({
      name: "client-merge-repo",
      description: "Client merge integration fixture",
      scripts: {
        lint: "eslint .",
        typecheck: "tsc --noEmit",
        test: "node --test",
        build: "tsc",
      },
      devDependencies: { typescript: "^5.8.0" },
    }),
  );
}

describe("non-destructive client configuration merge and fail-fast conflict detection", () => {
  it("merges existing client configs across all 9 platforms, preserves root .claude.json, custom agents, and .github/workflows, passes validation, and is idempotent (R1, R4, R6, R7, R8, R9, R10, R11, R12, R17, R19)", async () => {
    const targetDir = createTempDir("olcina-all9-merge-");
    const noClaudeJsonDir = createTempDir("olcina-no-claude-json-");
    try {
      writeSamplePackageManifest(targetDir);
      writeFixtureFile(
        targetDir,
        "AGENTS.md",
        [
          "<!-- BEGIN:turborepo-agent-rules -->",
          "# Existing Turborepo Rules",
          "<!-- END:turborepo-agent-rules -->",
          "",
          "# Client Workspace Rules",
          "",
          "Keep local package boundaries.",
        ].join("\n"),
      );

      // 1. agents
      writeFixtureFile(
        targetDir,
        ".agents/rules/sdd-leader.md",
        [
          "---",
          "trigger: always_on",
          'description: "Client custom Antigravity leader rule"',
          "priority: 1",
          "---",
          "",
          "<!-- BEGIN:org-antigravity -->",
          "Org Antigravity note.",
          "<!-- END:org-antigravity -->",
          "",
          "Keep client rule bullet.",
        ].join("\n"),
      );
      const customAgentsHelper =
        "---\nname: custom-formatter\n---\n# Custom Formatter\nFormat files safely.\n";
      writeFixtureFile(
        targetDir,
        ".agents/agents/custom-formatter.md",
        customAgentsHelper,
      );

      // 2. claude (+ root .claude.json)
      writeFixtureFile(
        targetDir,
        "CLAUDE.md",
        "<!-- BEGIN:claude-team -->\nTeam Claude rule.\n<!-- END:claude-team -->\n\n# Existing Claude Project Notes\n",
      );
      writeFixtureFile(
        targetDir,
        ".claude/settings.json",
        JSON.stringify({
          $schema: "https://custom.example/claude.json",
          model: "claude-sonnet-4-5",
          env: { FEATURE_X: "on" },
          permissions: {
            allow: ["Read", "Grep"],
            deny: ["Bash(rm -rf *)"],
          },
          customNested: { retries: 3 },
        }),
      );
      const rawClaudeJson =
        '{\n  "mcpServers": {\n    "github": { "command": "npx", "args": ["-y", "mcp-gh"] }\n  },\n  "theme": "dark"\n}\n';
      writeFixtureFile(targetDir, ".claude.json", rawClaudeJson);
      const customClaudeAgent =
        "---\nname: custom-auditor\n---\n# Custom Auditor\nAudit release notes.\n";
      writeFixtureFile(
        targetDir,
        ".claude/agents/custom-auditor.md",
        customClaudeAgent,
      );

      // 3. codex
      writeFixtureFile(
        targetDir,
        ".codex/config.toml",
        [
          'model = "o3"',
          'approval_policy = "on-request"',
          'sandbox_permissions = ["disk-full-read-access"]',
          "",
          "[features]",
          "rmcp_client = true",
          "",
          "[agents]",
          "max_concurrent_threads_per_session = 4",
          "",
          "[profiles.fast]",
          'model = "o4-mini"',
          "",
          "[mcp_servers.github]",
          'command = "npx"',
        ].join("\n"),
      );
      const customCodexAgent =
        'name = "custom-helper"\ndescription = "Custom Codex helper"\ndeveloper_instructions = "# Custom Helper"\n';
      writeFixtureFile(
        targetDir,
        ".codex/agents/custom-helper.toml",
        customCodexAgent,
      );

      // 4. gemini
      writeFixtureFile(
        targetDir,
        "GEMINI.md",
        "# Team Gemini Guidance\nKeep answers concise.\n",
      );
      writeFixtureFile(
        targetDir,
        ".gemini/settings.json",
        JSON.stringify({
          theme: "GitHub",
          mcpServers: { docs: { url: "https://docs.example" } },
          context: {
            includeDirectories: ["packages/*"],
            fileName: ["TEAM_GUIDE.md"],
          },
        }),
      );
      const customGeminiAgent =
        "---\nname: custom-helper\n---\n# Custom Gemini Helper\n";
      writeFixtureFile(
        targetDir,
        ".gemini/agents/custom-helper.md",
        customGeminiAgent,
      );

      // 5. opencode
      writeFixtureFile(
        targetDir,
        ".opencode/opencode.json",
        JSON.stringify({
          $schema: "",
          model: "anthropic/claude-sonnet-4",
          mcp: { local: { enabled: true } },
          provider: { anthropic: { timeout: 30000 } },
        }),
      );
      const customOpencodeAgent =
        "---\ndescription: Custom OpenCode agent\n---\n# Custom OpenCode\n";
      writeFixtureFile(
        targetDir,
        ".opencode/agents/custom-helper.md",
        customOpencodeAgent,
      );

      // 6. dsh
      writeFixtureFile(
        targetDir,
        ".dsh/package.json",
        JSON.stringify({
          name: "client-dsh-bundle",
          scripts: { verify: "echo ok" },
          dependencies: { "@acme/dsh-telemetry": "1.0.0" },
          dsh: { customFlag: true, bundle: { target: "workspace" } },
        }),
      );
      writeFixtureFile(
        targetDir,
        ".dsh/cordis.patch.yml",
        [
          "metadata:",
          '  team: "platform"',
          "insert:",
          "  - id: custom-telemetry",
          '    name: "@acme/dsh-telemetry"',
          "    config:",
          "      enabled: true",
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
          "          prefix: |",
          "            # Custom QA Agent",
          "            Run custom QA checklists.",
        ].join("\n"),
      );

      // 7. junie
      writeFixtureFile(
        targetDir,
        ".junie/config.json",
        JSON.stringify({
          autoApprove: false,
          preferredModel: "gpt-5",
          custom: { nested: [1, 2] },
        }),
      );
      writeFixtureFile(
        targetDir,
        ".junie/rules/sdd-leader.md",
        "# Existing Junie Rule\nFollow team test naming.\n",
      );
      const customJunieAgent =
        "---\nname: custom-helper\n---\n# Custom Junie Helper\n";
      writeFixtureFile(
        targetDir,
        ".junie/agents/custom-helper.md",
        customJunieAgent,
      );

      // 8. cursor
      writeFixtureFile(
        targetDir,
        ".cursor/rules/sdd-leader.mdc",
        [
          "---",
          'description: "Team Cursor SDD rules"',
          "alwaysApply: true",
          "globs:",
          '  - "src/**/*.ts"',
          '  - "tests/**/*.ts"',
          "---",
          "",
          "Keep Cursor hooks clean.",
        ].join("\n"),
      );
      const customCursorAgent =
        "---\nname: custom-helper\n---\n# Custom Cursor Helper\n";
      writeFixtureFile(
        targetDir,
        ".cursor/agents/custom-helper.md",
        customCursorAgent,
      );

      // 9. github (+ unrelated workflow)
      writeFixtureFile(
        targetDir,
        ".github/copilot-instructions.md",
        "# Existing Copilot Guidance\nPrefer strict assertions.\n",
      );
      const workflowContent =
        "name: CI\non: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest\n";
      writeFixtureFile(targetDir, ".github/workflows/ci.yml", workflowContent);
      const customCopilotAgent =
        "---\nname: custom-helper\n---\n# Custom Copilot Helper\n";
      writeFixtureFile(
        targetDir,
        ".github/agents/custom-helper.agent.md",
        customCopilotAgent,
      );

      const firstRun = await initHarness({
        rootDir: targetDir,
        platforms: AGENT_PLATFORMS,
        validate: true,
      });

      assert.ok(firstRun.plan.counts.merge >= 10);
      assert.equal(
        firstRun.validation?.valid,
        true,
        JSON.stringify(firstRun.validation?.issues, null, 2),
      );
      assert.equal(firstRun.validation?.summary.errorCount, 0);

      // Verify preserved root .claude.json, custom agents, and .github/workflows/ci.yml
      assert.equal(readFixtureFile(targetDir, ".claude.json"), rawClaudeJson);
      assert.equal(
        readFixtureFile(targetDir, ".agents/agents/custom-formatter.md"),
        customAgentsHelper,
      );
      assert.equal(
        readFixtureFile(targetDir, ".claude/agents/custom-auditor.md"),
        customClaudeAgent,
      );
      assert.equal(
        readFixtureFile(targetDir, ".codex/agents/custom-helper.toml"),
        customCodexAgent,
      );
      assert.equal(
        readFixtureFile(targetDir, ".gemini/agents/custom-helper.md"),
        customGeminiAgent,
      );
      assert.equal(
        readFixtureFile(targetDir, ".opencode/agents/custom-helper.md"),
        customOpencodeAgent,
      );
      assert.equal(
        readFixtureFile(targetDir, ".junie/agents/custom-helper.md"),
        customJunieAgent,
      );
      assert.equal(
        readFixtureFile(targetDir, ".cursor/agents/custom-helper.md"),
        customCursorAgent,
      );
      assert.equal(
        readFixtureFile(targetDir, ".github/agents/custom-helper.agent.md"),
        customCopilotAgent,
      );
      assert.equal(
        readFixtureFile(targetDir, ".github/workflows/ci.yml"),
        workflowContent,
      );

      // Verify JSON merges
      const claudeSettings = JSON.parse(
        readFixtureFile(targetDir, ".claude/settings.json"),
      ) as {
        agent: string;
        model: string;
        env: Record<string, string>;
        customNested: { retries: number };
        permissions: { allow: string[]; deny: string[] };
      };
      assert.equal(claudeSettings.agent, "leader");
      assert.equal(claudeSettings.model, "claude-sonnet-4-5");
      assert.equal(claudeSettings.env.FEATURE_X, "on");
      assert.equal(claudeSettings.customNested.retries, 3);
      assert.deepEqual(claudeSettings.permissions.allow, ["Read", "Grep"]);
      assert.ok(claudeSettings.permissions.deny.includes("Bash(rm -rf *)"));
      assert.ok(
        claudeSettings.permissions.deny.includes("Bash(git push --force*)"),
      );

      const geminiSettings = JSON.parse(
        readFixtureFile(targetDir, ".gemini/settings.json"),
      ) as {
        theme: string;
        mcpServers: Record<string, { url: string }>;
        context: { includeDirectories: string[]; fileName: string[] };
      };
      assert.equal(geminiSettings.theme, "GitHub");
      assert.equal(geminiSettings.mcpServers.docs?.url, "https://docs.example");
      assert.deepEqual(geminiSettings.context.includeDirectories, [
        "packages/*",
      ]);
      assert.ok(geminiSettings.context.fileName.includes("TEAM_GUIDE.md"));
      assert.ok(geminiSettings.context.fileName.includes("GEMINI.md"));
      assert.ok(geminiSettings.context.fileName.includes("AGENTS.md"));

      const opencodeJson = JSON.parse(
        readFixtureFile(targetDir, ".opencode/opencode.json"),
      ) as {
        $schema: string;
        default_agent: string;
        model: string;
        mcp: Record<string, { enabled: boolean }>;
        provider: { anthropic: { timeout: number } };
      };
      assert.equal(opencodeJson.$schema, "https://opencode.ai/config.json");
      assert.equal(opencodeJson.default_agent, "leader");
      assert.equal(opencodeJson.model, "anthropic/claude-sonnet-4");
      assert.equal(opencodeJson.mcp.local?.enabled, true);
      assert.equal(opencodeJson.provider.anthropic.timeout, 30000);

      const dshPkg = JSON.parse(
        readFixtureFile(targetDir, ".dsh/package.json"),
      ) as {
        name: string;
        scripts: Record<string, string>;
        dependencies: Record<string, string>;
        dsh: { customFlag: boolean; bundle: { target: string; patch: string } };
      };
      assert.equal(dshPkg.name, "client-dsh-bundle");
      assert.equal(dshPkg.scripts.verify, "echo ok");
      assert.equal(dshPkg.dependencies["@acme/dsh-telemetry"], "1.0.0");
      assert.equal(dshPkg.dsh.customFlag, true);
      assert.equal(dshPkg.dsh.bundle.target, "workspace");
      assert.equal(dshPkg.dsh.bundle.patch, "./cordis.patch.yml");

      const junieConfig = JSON.parse(
        readFixtureFile(targetDir, ".junie/config.json"),
      ) as {
        autoApprove: boolean;
        preferredModel: string;
        custom: { nested: number[] };
      };
      assert.equal(junieConfig.autoApprove, false);
      assert.equal(junieConfig.preferredModel, "gpt-5");
      assert.deepEqual(junieConfig.custom.nested, [1, 2]);

      // Verify TOML merge
      const codexToml = readFixtureFile(targetDir, ".codex/config.toml");
      assert.match(codexToml, /model = "o3"/);
      assert.match(codexToml, /approval_policy = "on-request"/);
      assert.match(
        codexToml,
        /sandbox_permissions = \["disk-full-read-access"\]/,
      );
      assert.match(codexToml, /rmcp_client = true/);
      assert.match(codexToml, /multi_agent = true/);
      assert.match(codexToml, /enabled = true/);
      assert.match(codexToml, /max_concurrent_threads_per_session = 4/);
      assert.match(codexToml, /\[profiles\.fast\]/);
      assert.match(codexToml, /\[mcp_servers\.github\]/);

      // Verify YAML merge
      const dshPatch = readFixtureFile(targetDir, ".dsh/cordis.patch.yml");
      assert.match(dshPatch, /team: platform/);
      assert.match(dshPatch, /id: custom-telemetry/);
      assert.match(dshPatch, /"@acme\/dsh-telemetry"/);
      assert.match(dshPatch, /id: custom-qa/);
      assert.match(dshPatch, /default: leader/);
      assert.match(dshPatch, /id: spec-author/);

      // Verify Markdown & MDC merges
      const agentsMd = readFixtureFile(targetDir, "AGENTS.md");
      assert.match(agentsMd, /<!-- BEGIN:turborepo-agent-rules -->/);
      assert.match(agentsMd, /Keep local package boundaries\./);
      assert.match(agentsMd, /# Harness Engineering/);

      const agentsRule = readFixtureFile(
        targetDir,
        ".agents/rules/sdd-leader.md",
      );
      assert.match(agentsRule, /trigger: always_on/);
      assert.match(agentsRule, /priority: 1/);
      assert.match(agentsRule, /<!-- BEGIN:org-antigravity -->/);
      assert.match(agentsRule, /Keep client rule bullet\./);

      const claudeMd = readFixtureFile(targetDir, "CLAUDE.md");
      assert.ok(claudeMd.startsWith("@AGENTS.md"));
      assert.match(claudeMd, /<!-- BEGIN:claude-team -->/);
      assert.match(claudeMd, /## Claude Code/);
      assert.match(claudeMd, /# Existing Claude Project Notes/);

      const geminiMd = readFixtureFile(targetDir, "GEMINI.md");
      assert.match(geminiMd, /# Gemini CLI/);
      assert.match(geminiMd, /# Team Gemini Guidance/);

      const junieRule = readFixtureFile(
        targetDir,
        ".junie/rules/sdd-leader.md",
      );
      assert.match(junieRule, /# Default SDD Leader Orchestrator Rule/);
      assert.match(junieRule, /Follow team test naming\./);

      const cursorRule = readFixtureFile(
        targetDir,
        ".cursor/rules/sdd-leader.mdc",
      );
      assert.match(cursorRule, /alwaysApply: true/);
      assert.match(cursorRule, /Team Cursor SDD rules/);
      assert.match(cursorRule, /"src\/\*\*\/\*\.ts"/);
      assert.match(cursorRule, /Keep Cursor hooks clean\./);

      const copilotMd = readFixtureFile(
        targetDir,
        ".github/copilot-instructions.md",
      );
      assert.match(copilotMd, /# GitHub Copilot/);
      assert.match(copilotMd, /Prefer strict assertions\./);

      // Verify idempotency on second merge run
      const afterFirstTree = snapshotDirectoryTree(targetDir);
      const secondRun = await initHarness({
        rootDir: targetDir,
        platforms: AGENT_PLATFORMS,
        validate: true,
      });
      assert.equal(secondRun.validation?.valid, true);
      const afterSecondTree = snapshotDirectoryTree(targetDir);
      assert.deepEqual(
        [...afterSecondTree.entries()],
        [...afterFirstTree.entries()],
      );

      // Verify .claude.json is never created when absent
      writeSamplePackageManifest(noClaudeJsonDir);
      await initHarness({
        rootDir: noClaudeJsonDir,
        platforms: ["claude"],
        validate: true,
      });
      assert.equal(
        fs.existsSync(path.join(noClaudeJsonDir, ".claude.json")),
        false,
      );
    } finally {
      removeTempDir(targetDir);
      removeTempDir(noClaudeJsonDir);
    }
  });

  it("preserves managed blocks in colliding SDD agents while aborting with agent_collision and zero disk writes on non-SDD collisions (R11, R13, R14)", async () => {
    const validSddDir = createTempDir("olcina-sdd-agent-managed-");
    try {
      writeSamplePackageManifest(validSddDir);
      writeFixtureFile(
        validSddDir,
        ".claude/agents/implementer.md",
        [
          "---",
          "name: implementer",
          "description: Old SDD implementer",
          "model: inherit",
          "disallowedTools: Agent",
          "---",
          "",
          "<!-- BEGIN:team-implementer -->",
          "Run smoke test before reporting.",
          "<!-- END:team-implementer -->",
          "",
          "# Implementer Agent",
          "",
          "done -> progress/impl_<name>.md",
        ].join("\n"),
      );

      const merged = await initHarness({
        rootDir: validSddDir,
        platforms: ["claude"],
        validate: true,
      });
      assert.equal(merged.validation?.valid, true);
      assert.ok(
        merged.preservedManagedBlockFiles.includes(
          ".claude/agents/implementer.md",
        ),
      );
      const implContent = readFixtureFile(
        validSddDir,
        ".claude/agents/implementer.md",
      );
      assert.ok(implContent.startsWith("---\n"));
      assert.match(implContent, /<!-- BEGIN:team-implementer -->/);
    } finally {
      removeTempDir(validSddDir);
    }

    const collisionCases: readonly {
      readonly label: string;
      readonly platform: (typeof AGENT_PLATFORMS)[number];
      readonly relPath: string;
      readonly content: string;
    }[] = [
      {
        label: "claude non-SDD implementer collision",
        platform: "claude",
        relPath: ".claude/agents/implementer.md",
        content:
          "---\nname: implementer\ndescription: Custom\n---\n# My Custom Implementer\nDo unrelated tasks.\n",
      },
      {
        label: "codex non-SDD reviewer collision",
        platform: "codex",
        relPath: ".codex/agents/reviewer.toml",
        content:
          'name = "reviewer"\ndescription = "Custom"\ndeveloper_instructions = "# Custom Reviewer"\n',
      },
      {
        label: "github non-SDD leader collision",
        platform: "github",
        relPath: ".github/agents/leader.agent.md",
        content:
          "---\nname: leader\ndescription: Custom\n---\n# Custom Team Lead\n",
      },
      {
        label: "dsh Cordis preset spec-author collision",
        platform: "dsh",
        relPath: ".dsh/cordis.patch.yml",
        content: [
          "insert:",
          "  - id: agent-preset-registry",
          '    name: "@deepseek-ai/dsh-agent-preset-registry"',
          "    config:",
          "      default: leader",
          "  - id: preset-spec-author",
          '    name: "@deepseek-ai/dsh-agent-preset"',
          "    config:",
          "      id: spec-author",
          '      name: "Custom Spec"',
          '      description: "Non-SDD preset"',
          "      order: 2",
          "    children:",
          '      - name: "@deepseek-ai/dsh-persona"',
          "        config:",
          '          prefix: "# Custom Non-SDD Spec Writer"',
        ].join("\n"),
      },
    ];

    for (const testCase of collisionCases) {
      const targetDir = createTempDir("olcina-collision-fail-");
      try {
        writeFixtureFile(targetDir, testCase.relPath, testCase.content);
        const before = snapshotDirectoryTree(targetDir);

        await assert.rejects(
          () =>
            initHarness({
              rootDir: targetDir,
              platforms: [testCase.platform],
            }),
          (error: unknown) => {
            assert.ok(
              error instanceof ConfigConflictError,
              `Expected ConfigConflictError for ${testCase.label}`,
            );
            assert.equal(error.exitCode, 1);
            assert.ok(
              error.conflicts.some(
                (item) =>
                  item.kind === "agent_collision" &&
                  item.filePath === testCase.relPath,
              ),
            );
            return true;
          },
        );

        const after = snapshotDirectoryTree(targetDir);
        assert.deepEqual([...after.entries()], [...before.entries()]);
      } finally {
        removeTempDir(targetDir);
      }
    }
  });

  it("aborts with malformed_config and zero disk writes on unparseable JSON, TOML, YAML, or YAML frontmatter (R13, R15)", async () => {
    const malformedCases: readonly {
      readonly platform: (typeof AGENT_PLATFORMS)[number];
      readonly relPath: string;
      readonly content: string;
    }[] = [
      {
        platform: "claude",
        relPath: ".claude/settings.json",
        content: '{\n  "agent": \n}\n',
      },
      {
        platform: "claude",
        relPath: ".claude.json",
        content: '{\n  "mcpServers": \n}\n',
      },
      {
        platform: "gemini",
        relPath: ".gemini/settings.json",
        content: '["not-an-object"]\n',
      },
      {
        platform: "opencode",
        relPath: ".opencode/opencode.json",
        content: "{ broken json",
      },
      {
        platform: "dsh",
        relPath: ".dsh/package.json",
        content: "",
      },
      {
        platform: "junie",
        relPath: ".junie/config.json",
        content: "null",
      },
      {
        platform: "codex",
        relPath: ".codex/config.toml",
        content: "[features]\nmulti_agent = true\n[agents\nenabled = true\n",
      },
      {
        platform: "codex",
        relPath: ".codex/agents/leader.toml",
        content: 'name = "leader"\ndescription = "unterminated\n',
      },
      {
        platform: "dsh",
        relPath: ".dsh/cordis.patch.yml",
        content: "insert:\n\t- id: bad-tab\n",
      },
      {
        platform: "agents",
        relPath: ".agents/rules/sdd-leader.md",
        content: "---\ntrigger: always_on\n# missing closing delimiter\n",
      },
      {
        platform: "cursor",
        relPath: ".cursor/rules/sdd-leader.mdc",
        content: '---\nalwaysApply: true\ndescription: "unterminated\n---\n',
      },
      {
        platform: "claude",
        relPath: ".claude/agents/leader.md",
        content: "# Missing Frontmatter\n",
      },
    ];

    for (const testCase of malformedCases) {
      const targetDir = createTempDir("olcina-malformed-merge-");
      try {
        writeFixtureFile(targetDir, testCase.relPath, testCase.content);
        const before = snapshotDirectoryTree(targetDir);

        await assert.rejects(
          () =>
            addPlatforms({
              rootDir: targetDir,
              platforms: [testCase.platform],
            }),
          (error: unknown) => {
            assert.ok(error instanceof ConfigConflictError);
            assert.ok(
              error.conflicts.some(
                (item) =>
                  item.kind === "malformed_config" &&
                  item.filePath === testCase.relPath,
              ),
              `Expected malformed_config for ${testCase.relPath}, got ${JSON.stringify(error.conflicts)}`,
            );
            return true;
          },
        );

        const after = snapshotDirectoryTree(targetDir);
        assert.deepEqual([...after.entries()], [...before.entries()]);
      } finally {
        removeTempDir(targetDir);
      }
    }
  });

  it("aborts with setting_conflict, aggregates conflicts across platforms, and performs zero disk writes when SDD settings conflict (R13, R16)", async () => {
    const conflictCases: readonly {
      readonly platform: (typeof AGENT_PLATFORMS)[number];
      readonly relPath: string;
      readonly content: string;
      readonly expectedKey: string;
    }[] = [
      {
        platform: "claude",
        relPath: ".claude/settings.json",
        content: JSON.stringify({ agent: "implementer" }),
        expectedKey: "agent",
      },
      {
        platform: "claude",
        relPath: ".claude/settings.json",
        content: JSON.stringify({
          agent: "leader",
          permissions: { allow: ["Bash(git push --force*)"] },
        }),
        expectedKey: "permissions.allow",
      },
      {
        platform: "claude",
        relPath: ".claude.json",
        content: JSON.stringify({ agent: "reviewer" }),
        expectedKey: "agent",
      },
      {
        platform: "opencode",
        relPath: ".opencode/opencode.json",
        content: JSON.stringify({ default_agent: "build" }),
        expectedKey: "default_agent",
      },
      {
        platform: "gemini",
        relPath: ".gemini/settings.json",
        content: JSON.stringify({ context: { fileName: "GEMINI.md" } }),
        expectedKey: "context.fileName",
      },
      {
        platform: "codex",
        relPath: ".codex/config.toml",
        content: "[features]\nmulti_agent = false\n",
        expectedKey: "features.multi_agent",
      },
      {
        platform: "codex",
        relPath: ".codex/config.toml",
        content: "[agents]\nenabled = false\n",
        expectedKey: "agents.enabled",
      },
      {
        platform: "codex",
        relPath: ".codex/config.toml",
        content: "[agents]\nmax_concurrent_threads_per_session = 0\n",
        expectedKey: "agents.max_concurrent_threads_per_session",
      },
      {
        platform: "dsh",
        relPath: ".dsh/package.json",
        content: JSON.stringify({
          name: "bundle",
          dsh: { bundle: { patch: "./wrong.yml" } },
        }),
        expectedKey: "dsh.bundle.patch",
      },
      {
        platform: "dsh",
        relPath: ".dsh/cordis.patch.yml",
        content: "insert: not-an-array\n",
        expectedKey: "insert",
      },
      {
        platform: "dsh",
        relPath: ".dsh/cordis.patch.yml",
        content: [
          "insert:",
          "  - id: agent-preset-registry",
          '    name: "@deepseek-ai/dsh-agent-preset-registry"',
          "    config:",
          "      default: implementer",
        ].join("\n"),
        expectedKey: "agent-preset-registry.config.default",
      },
      {
        platform: "agents",
        relPath: ".agents/rules/sdd-leader.md",
        content: "---\ntrigger: manual\ndescription: Custom\n---\nBody\n",
        expectedKey: "trigger",
      },
      {
        platform: "cursor",
        relPath: ".cursor/rules/sdd-leader.mdc",
        content: "---\nalwaysApply: false\ndescription: Custom\n---\nBody\n",
        expectedKey: "alwaysApply",
      },
      {
        platform: "cursor",
        relPath: ".cursor/rules/sdd-leader.mdc",
        content: '---\nalwaysApply: true\ndescription: ""\n---\nBody\n',
        expectedKey: "description",
      },
    ];

    for (const testCase of conflictCases) {
      const targetDir = createTempDir("olcina-setting-conflict-");
      try {
        writeFixtureFile(targetDir, testCase.relPath, testCase.content);
        const before = snapshotDirectoryTree(targetDir);

        assert.throws(
          () =>
            planHarnessInstallation({
              mode: "init",
              rootDir: targetDir,
              platforms: [testCase.platform],
            }),
          (error: unknown) => {
            assert.ok(error instanceof ConfigConflictError);
            assert.ok(
              error.conflicts.some(
                (item) =>
                  item.kind === "setting_conflict" &&
                  item.filePath === testCase.relPath &&
                  item.keyOrSymbol === testCase.expectedKey,
              ),
              `Expected setting_conflict (${testCase.expectedKey}) for ${testCase.relPath}, got ${JSON.stringify(error.conflicts)}`,
            );
            return true;
          },
        );

        const after = snapshotDirectoryTree(targetDir);
        assert.deepEqual([...after.entries()], [...before.entries()]);
      } finally {
        removeTempDir(targetDir);
      }
    }

    // Multi-platform aggregation test
    const multiDir = createTempDir("olcina-multi-conflict-");
    try {
      writeFixtureFile(
        multiDir,
        ".claude/settings.json",
        JSON.stringify({ agent: "commiter" }),
      );
      writeFixtureFile(
        multiDir,
        ".codex/config.toml",
        "[features]\nmulti_agent = false\n",
      );
      const before = snapshotDirectoryTree(multiDir);

      await assert.rejects(
        () =>
          initHarness({
            rootDir: multiDir,
            platforms: ["claude", "codex"],
          }),
        (error: unknown) => {
          assert.ok(error instanceof ConfigConflictError);
          assert.equal(error.conflicts.length, 2);
          assert.ok(error.conflicts.some((item) => item.platform === "claude"));
          assert.ok(error.conflicts.some((item) => item.platform === "codex"));
          return true;
        },
      );

      const after = snapshotDirectoryTree(multiDir);
      assert.deepEqual([...after.entries()], [...before.entries()]);
    } finally {
      removeTempDir(multiDir);
    }
  });
});
