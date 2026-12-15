import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import {
  AGENT_PLATFORMS,
  type AgentPlatform,
  CliUsageError,
  ConfigConflictError,
  createPlatformStrategyRegistry,
  getPlatformStrategy,
  initHarness,
  PLATFORM_ENTRY_FILES,
  PLATFORM_METADATA,
  PLATFORM_STRATEGIES,
  type PlatformContentContext,
  type PlatformInstallStrategyRegistry,
  type PlatformStrategy,
  type PlatformTemplateEntry,
} from "@carlos-olcina/ia";
import {
  CLI_PACKAGE_ROOT,
  createTempDir,
  readFixtureFile,
  removeTempDir,
  writeFixtureFile,
} from "./helpers.ts";

describe("per-platform strategy registry, derived constants, Markdown blocks, and JSON merges", () => {
  it("registers all 9 platform strategies in a ReadonlyMap and rejects unknown platforms with CliUsageError (R18, R29)", () => {
    const registry: PlatformInstallStrategyRegistry = PLATFORM_STRATEGIES;
    assert.equal(registry instanceof Map, true);
    assert.equal(registry.size, 9);
    assert.deepEqual(Array.from(registry.keys()), [...AGENT_PLATFORMS]);

    const claude = registry.get("claude");
    assert.ok(claude !== undefined);
    assert.equal(claude, getPlatformStrategy("claude"));
    assert.equal(claude.id, "claude");
    assert.equal(claude.metadata.entryFile, "CLAUDE.md");

    const entries: readonly PlatformTemplateEntry[] =
      claude.getTemplateEntries();
    assert.equal(entries[0]?.projectRel, "CLAUDE.md");
    assert.equal(entries[1]?.projectRel, ".claude/settings.json");

    const defaultRebuilt = createPlatformStrategyRegistry();
    assert.equal(defaultRebuilt instanceof Map, true);
    assert.equal(defaultRebuilt.size, 9);

    const customRegistry = createPlatformStrategyRegistry([claude]);
    assert.equal(customRegistry instanceof Map, true);
    assert.equal(customRegistry.size, 1);
    assert.equal(customRegistry.get("claude"), claude);

    assert.throws(
      () => getPlatformStrategy("unknown-tool" as AgentPlatform),
      (error: unknown) => {
        assert.ok(error instanceof CliUsageError);
        assert.equal(error.exitCode, 2);
        assert.match(error.message, /Unknown platform/);
        return true;
      },
    );
  });

  it("derives PLATFORM_METADATA, PLATFORM_TEMPLATE_FILES, and PLATFORM_ENTRY_FILES directly from PLATFORM_STRATEGIES (R18, R29, R30)", async () => {
    const constantsModule = (await import(
      pathToFileURL(path.join(CLI_PACKAGE_ROOT, "dist/const/index.js")).href
    )) as {
      readonly PLATFORM_TEMPLATE_FILES: Readonly<
        Record<AgentPlatform, readonly PlatformTemplateEntry[]>
      >;
    };

    assert.deepEqual(Object.keys(PLATFORM_METADATA), [...AGENT_PLATFORMS]);
    assert.deepEqual(Object.keys(constantsModule.PLATFORM_TEMPLATE_FILES), [
      ...AGENT_PLATFORMS,
    ]);

    for (const platform of AGENT_PLATFORMS) {
      const strategy: PlatformStrategy = getPlatformStrategy(platform);
      assert.deepEqual(PLATFORM_METADATA[platform], strategy.metadata);
      assert.equal(PLATFORM_ENTRY_FILES[platform], strategy.metadata.entryFile);

      const entries = strategy.getTemplateEntries();
      assert.deepEqual(
        constantsModule.PLATFORM_TEMPLATE_FILES[platform],
        entries,
      );
      assert.ok(entries.length >= 2);
      for (const entry of entries) {
        assert.ok(
          entry.projectRel.startsWith(`.${platform}/`) ||
            entry.projectRel === strategy.metadata.entryFile,
          `Unexpected projectRel "${entry.projectRel}" for "${platform}".`,
        );
      }
    }

    assert.equal(PLATFORM_ENTRY_FILES.claude, "CLAUDE.md");
    assert.equal(PLATFORM_ENTRY_FILES.gemini, "GEMINI.md");
    assert.equal(PLATFORM_ENTRY_FILES.agents, undefined);
  });

  it("preserves Markdown and .mdc managed blocks on overwrite while writing TOML/YAML verbatim (R12, R29)", async () => {
    const markdownCases: readonly {
      readonly platform: AgentPlatform;
      readonly entry: PlatformTemplateEntry;
    }[] = [
      {
        platform: "agents",
        entry: {
          templateRel: "agents/rules/sdd-leader.md",
          projectRel: ".agents/rules/sdd-leader.md",
        },
      },
      {
        platform: "claude",
        entry: { templateRel: "CLAUDE.md", projectRel: "CLAUDE.md" },
      },
      {
        platform: "gemini",
        entry: { templateRel: "GEMINI.md", projectRel: "GEMINI.md" },
      },
      {
        platform: "opencode",
        entry: {
          templateRel: "opencode/agents/leader.md",
          projectRel: ".opencode/agents/leader.md",
        },
      },
      {
        platform: "junie",
        entry: {
          templateRel: "junie/rules/sdd-leader.md",
          projectRel: ".junie/rules/sdd-leader.md",
        },
      },
      {
        platform: "cursor",
        entry: {
          templateRel: "cursor/rules/sdd-leader.mdc",
          projectRel: ".cursor/rules/sdd-leader.mdc",
        },
      },
      {
        platform: "github",
        entry: {
          templateRel: "github/copilot-instructions.md",
          projectRel: ".github/copilot-instructions.md",
        },
      },
    ];

    const managedBlock = [
      "<!-- BEGIN:team-rule -->",
      "Preserve team guidance across SDD updates.",
      "<!-- END:team-rule -->",
    ].join("\n");

    for (const testCase of markdownCases) {
      const strategy = getPlatformStrategy(testCase.platform);
      const createCtx: PlatformContentContext = {
        entry: testCase.entry,
        templateContent: "# Canonical Rule\n",
        action: "create",
      };
      const createResult = strategy.prepareContent(createCtx);
      assert.equal(createResult.preservesManagedBlocks, false);
      assert.equal(createResult.content, "# Canonical Rule\n");

      const overwriteCtx: PlatformContentContext = {
        entry: testCase.entry,
        templateContent: "# Canonical Rule\n",
        action: "overwrite",
        existingContent: `${managedBlock}\n\n---\n\n# Old Rule\n`,
      };
      const overwriteResult = strategy.prepareContent(overwriteCtx);
      assert.equal(overwriteResult.preservesManagedBlocks, true);
      assert.match(overwriteResult.content, /<!-- BEGIN:team-rule -->/);
      assert.match(overwriteResult.content, /# Canonical Rule/);
    }

    const codexResult = getPlatformStrategy("codex").prepareContent({
      entry: {
        templateRel: "codex/config.toml",
        projectRel: ".codex/config.toml",
      },
      templateContent: 'model = "o3"\n',
      action: "overwrite",
      existingContent: "<!-- BEGIN:ignored -->\nx\n<!-- END:ignored -->\n",
    });
    assert.equal(codexResult.preservesManagedBlocks, false);
    assert.equal(codexResult.content, 'model = "o3"\n');

    const dshPatchResult = getPlatformStrategy("dsh").prepareContent({
      entry: {
        templateRel: "dsh/cordis.patch.yml",
        projectRel: ".dsh/cordis.patch.yml",
      },
      templateContent: "insert: []\n",
      action: "overwrite",
      existingContent: "insert:\n  - old\n",
    });
    assert.equal(dshPatchResult.preservesManagedBlocks, false);
    assert.equal(dshPatchResult.content, "insert: []\n");

    const targetDir = createTempDir("olcina-platform-md-overwrite-");
    try {
      writeFixtureFile(
        targetDir,
        "GEMINI.md",
        `${managedBlock}\n\n---\n\n# Old Gemini Entry\n`,
      );
      writeFixtureFile(
        targetDir,
        ".github/copilot-instructions.md",
        `${managedBlock}\n\n---\n\n# Old Copilot Instructions\n`,
      );
      const result = await initHarness({
        rootDir: targetDir,
        platforms: ["gemini", "github"],
        conflictPolicy: "overwrite",
        validate: true,
      });
      assert.equal(result.validation?.valid, true);
      assert.ok(result.preservedManagedBlockFiles.includes("GEMINI.md"));
      assert.ok(
        result.preservedManagedBlockFiles.includes(
          ".github/copilot-instructions.md",
        ),
      );
      assert.match(
        readFixtureFile(targetDir, "GEMINI.md"),
        /<!-- BEGIN:team-rule -->/,
      );
      assert.match(
        readFixtureFile(targetDir, ".github/copilot-instructions.md"),
        /<!-- BEGIN:team-rule -->/,
      );
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("merges non-conflicting JSON settings on overwrite for claude, gemini, opencode, junie, and dsh and passes agent-conf validation (R11, R14, R29)", async () => {
    const targetDir = createTempDir("olcina-json-merge-");
    try {
      writeFixtureFile(
        targetDir,
        "package.json",
        JSON.stringify({
          name: "json-merge-repo",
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
        JSON.stringify({
          $schema: "https://custom.schema.example/claude.json",
          agent: "custom-agent",
          model: "claude-sonnet-4-5",
          env: { CUSTOM_ENV: "enabled" },
          permissions: {
            allow: ["Read", "Grep"],
            deny: ["Bash(rm -rf *)"],
          },
        }),
      );
      writeFixtureFile(
        targetDir,
        ".gemini/settings.json",
        JSON.stringify({
          theme: "GitHub",
          context: {
            includeDirectories: ["packages/*"],
            fileName: ["TEAM_GUIDE.md", "GEMINI.md"],
          },
        }),
      );
      writeFixtureFile(
        targetDir,
        ".opencode/opencode.json",
        JSON.stringify({
          $schema: "",
          default_agent: "build",
          model: "anthropic/claude-sonnet-4",
          mcp: { local: { enabled: true } },
        }),
      );
      writeFixtureFile(
        targetDir,
        ".junie/config.json",
        JSON.stringify({
          autoApprove: false,
          preferredModel: "gpt-5",
        }),
      );
      writeFixtureFile(
        targetDir,
        ".dsh/package.json",
        JSON.stringify({
          name: "custom-dsh-bundle",
          scripts: { check: "echo ok" },
          dependencies: { "sample-plugin": "1.0.0" },
          dsh: {
            customFlag: true,
            bundle: {
              target: "workspace",
              patch: "./wrong-override.yml",
            },
          },
        }),
      );

      const result = await initHarness({
        rootDir: targetDir,
        platforms: ["claude", "gemini", "opencode", "junie", "dsh"],
        conflictPolicy: "overwrite",
        validate: true,
      });

      assert.equal(result.validation?.valid, true);
      assert.equal(result.validation?.summary.errorCount, 0);
      assert.equal(result.validation?.summary.warningCount, 0);

      const claudeJson = JSON.parse(
        readFixtureFile(targetDir, ".claude/settings.json"),
      ) as {
        $schema: string;
        agent: string;
        model: string;
        env: Record<string, string>;
        permissions: { allow: string[]; deny: string[] };
      };
      assert.equal(
        claudeJson.$schema,
        "https://custom.schema.example/claude.json",
      );
      assert.equal(claudeJson.agent, "leader");
      assert.equal(claudeJson.model, "claude-sonnet-4-5");
      assert.equal(claudeJson.env.CUSTOM_ENV, "enabled");
      assert.deepEqual(claudeJson.permissions.allow, ["Read", "Grep"]);
      assert.ok(
        claudeJson.permissions.deny.includes("Bash(git push --force*)"),
      );
      assert.ok(claudeJson.permissions.deny.includes("Bash(git push -f*)"));
      assert.ok(claudeJson.permissions.deny.includes("Bash(rm -rf *)"));

      const geminiJson = JSON.parse(
        readFixtureFile(targetDir, ".gemini/settings.json"),
      ) as {
        theme: string;
        context: { includeDirectories: string[]; fileName: string[] };
      };
      assert.equal(geminiJson.theme, "GitHub");
      assert.deepEqual(geminiJson.context.includeDirectories, ["packages/*"]);
      assert.ok(geminiJson.context.fileName.includes("GEMINI.md"));
      assert.ok(geminiJson.context.fileName.includes("AGENTS.md"));
      assert.ok(geminiJson.context.fileName.includes("TEAM_GUIDE.md"));

      const opencodeJson = JSON.parse(
        readFixtureFile(targetDir, ".opencode/opencode.json"),
      ) as {
        $schema: string;
        default_agent: string;
        model: string;
        mcp: Record<string, { enabled: boolean }>;
      };
      assert.equal(opencodeJson.$schema, "https://opencode.ai/config.json");
      assert.equal(opencodeJson.default_agent, "leader");
      assert.equal(opencodeJson.model, "anthropic/claude-sonnet-4");
      assert.equal(opencodeJson.mcp.local?.enabled, true);

      const junieJson = JSON.parse(
        readFixtureFile(targetDir, ".junie/config.json"),
      ) as {
        autoApprove: boolean;
        preferredModel: string;
      };
      assert.equal(junieJson.autoApprove, false);
      assert.equal(junieJson.preferredModel, "gpt-5");

      const dshJson = JSON.parse(
        readFixtureFile(targetDir, ".dsh/package.json"),
      ) as {
        name: string;
        scripts: Record<string, string>;
        dependencies: Record<string, string>;
        dsh: {
          customFlag: boolean;
          bundle: { target: string; patch: string };
        };
      };
      assert.equal(dshJson.name, "custom-dsh-bundle");
      assert.equal(dshJson.scripts.check, "echo ok");
      assert.equal(dshJson.dependencies["sample-plugin"], "1.0.0");
      assert.equal(dshJson.dsh.customFlag, true);
      assert.equal(dshJson.dsh.bundle.target, "workspace");
      assert.equal(dshJson.dsh.bundle.patch, "./cordis.patch.yml");
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("falls back safely to canonical template JSON when existing settings are malformed or non-object (R14, R29)", async () => {
    const jsonCases: readonly {
      readonly platform: AgentPlatform;
      readonly entry: PlatformTemplateEntry;
      readonly templateContent: string;
    }[] = [
      {
        platform: "claude",
        entry: {
          templateRel: "claude/settings.json",
          projectRel: ".claude/settings.json",
        },
        templateContent: JSON.stringify(
          {
            $schema: "https://json.schemastore.org/claude-code-settings.json",
            agent: "leader",
            permissions: { deny: ["Bash(git push --force*)"] },
          },
          null,
          2,
        ),
      },
      {
        platform: "gemini",
        entry: {
          templateRel: "gemini/settings.json",
          projectRel: ".gemini/settings.json",
        },
        templateContent: JSON.stringify(
          { context: { fileName: ["GEMINI.md", "AGENTS.md"] } },
          null,
          2,
        ),
      },
      {
        platform: "opencode",
        entry: {
          templateRel: "opencode/opencode.json",
          projectRel: ".opencode/opencode.json",
        },
        templateContent: JSON.stringify(
          {
            $schema: "https://opencode.ai/config.json",
            default_agent: "leader",
          },
          null,
          2,
        ),
      },
      {
        platform: "junie",
        entry: {
          templateRel: "junie/config.json",
          projectRel: ".junie/config.json",
        },
        templateContent: "{}\n",
      },
      {
        platform: "dsh",
        entry: {
          templateRel: "dsh/package.json",
          projectRel: ".dsh/package.json",
        },
        templateContent: JSON.stringify(
          {
            name: "sdd-agent-conf-dsh",
            dsh: { bundle: { patch: "./cordis.patch.yml" } },
          },
          null,
          2,
        ),
      },
    ];

    for (const testCase of jsonCases) {
      const strategy = getPlatformStrategy(testCase.platform);
      for (const badExisting of [
        "{ broken json",
        "[1, 2, 3]",
        "null",
        '"scalar"',
      ]) {
        const result = strategy.prepareContent({
          entry: testCase.entry,
          templateContent: testCase.templateContent,
          action: "overwrite",
          existingContent: badExisting,
        });
        assert.equal(result.content, testCase.templateContent);
        assert.equal(result.preservesManagedBlocks, false);
      }
    }

    const targetDir = createTempDir("olcina-malformed-json-");
    try {
      writeFixtureFile(targetDir, ".claude/settings.json", "{ not json");
      writeFixtureFile(targetDir, ".gemini/settings.json", '["array"]');
      writeFixtureFile(targetDir, ".dsh/package.json", "");

      const result = await initHarness({
        rootDir: targetDir,
        platforms: ["claude", "gemini", "dsh"],
        conflictPolicy: "overwrite",
        validate: true,
      });

      assert.equal(result.validation?.valid, true);
      assert.equal(result.validation?.summary.errorCount, 0);
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("exposes strategy-owned mergeContent and inspectAuxiliaryFiles across all 9 platforms including root .claude.json inspection (R6, R7)", () => {
    for (const platform of AGENT_PLATFORMS) {
      const strategy = getPlatformStrategy(platform);
      assert.equal(typeof strategy.mergeContent, "function");
      assert.equal(typeof strategy.inspectAuxiliaryFiles, "function");
    }

    const claude = getPlatformStrategy("claude");
    const absentDir = createTempDir("olcina-claude-aux-absent-");
    const validDir = createTempDir("olcina-claude-aux-valid-");
    const brokenDir = createTempDir("olcina-claude-aux-broken-");
    const conflictDir = createTempDir("olcina-claude-aux-conflict-");
    try {
      assert.deepEqual(
        claude.inspectAuxiliaryFiles({
          rootDir: absentDir,
          conflictPolicy: "merge",
        }),
        [],
      );

      const rawClaudeJson =
        '{\n  "mcpServers": { "fs": { "command": "npx" } }\n}\n';
      writeFixtureFile(validDir, ".claude.json", rawClaudeJson);
      const validAux = claude.inspectAuxiliaryFiles({
        rootDir: validDir,
        conflictPolicy: "merge",
      });
      assert.equal(validAux.length, 1);
      assert.equal(validAux[0]?.relativePath, ".claude.json");
      assert.equal(validAux[0]?.action, "skip");
      assert.equal(validAux[0]?.content, rawClaudeJson);

      writeFixtureFile(brokenDir, ".claude.json", "{ malformed");
      assert.throws(
        () =>
          claude.inspectAuxiliaryFiles({
            rootDir: brokenDir,
            conflictPolicy: "merge",
          }),
        (error: unknown) =>
          error instanceof ConfigConflictError &&
          error.conflicts[0]?.kind === "malformed_config" &&
          error.conflicts[0]?.filePath === ".claude.json",
      );

      writeFixtureFile(
        conflictDir,
        ".claude.json",
        JSON.stringify({ agent: "implementer" }),
      );
      assert.throws(
        () =>
          claude.inspectAuxiliaryFiles({
            rootDir: conflictDir,
            conflictPolicy: "merge",
          }),
        (error: unknown) =>
          error instanceof ConfigConflictError &&
          error.conflicts[0]?.kind === "setting_conflict" &&
          error.conflicts[0]?.filePath === ".claude.json" &&
          error.conflicts[0]?.keyOrSymbol === "agent",
      );
    } finally {
      removeTempDir(absentDir);
      removeTempDir(validDir);
      removeTempDir(brokenDir);
      removeTempDir(conflictDir);
    }
  });
});
