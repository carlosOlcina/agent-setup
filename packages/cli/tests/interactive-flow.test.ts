import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { AGENT_PLATFORMS, runCli } from "@carlos-olcina/ia";
import {
  CANCEL_TOKEN,
  createScriptedPromptAdapter,
  createTempDir,
  readFixtureFile,
  removeTempDir,
  snapshotDirectoryTree,
  writeFixtureFile,
} from "./helpers.ts";

describe("interactive English TUI flow and CTRL+C cancellation", () => {
  it("runs interactive init with colored banner, spinners, 9-platform (detected) hints, command validation, managed-block conflict prompt, and colored report (R5, R7, R10, R12, R14)", async () => {
    const targetDir = createTempDir("olcina-tui-init-");
    try {
      writeFixtureFile(
        targetDir,
        "package.json",
        JSON.stringify({
          name: "tui-demo",
          description: "Interactive demo project",
          scripts: {
            lint: "eslint .",
            typecheck: "tsc --noEmit",
            test: "node --test",
            build: "tsc -p tsconfig.build.json",
            format: "prettier --write .",
          },
          devDependencies: { typescript: "^5.8.0" },
        }),
      );
      writeFixtureFile(
        targetDir,
        "AGENTS.md",
        [
          "<!-- BEGIN:turborepo-agent-rules -->",
          "Turbo rules preserved interactively.",
          "<!-- END:turborepo-agent-rules -->",
          "",
          "# Old AGENTS",
        ].join("\n"),
      );
      writeFixtureFile(
        targetDir,
        ".claude/settings.json",
        '{"agent":"leader"}\n',
      );

      const { adapter, recorded } = createScriptedPromptAdapter({
        textAnswers: [
          targetDir,
          "tui-demo-app",
          "Interactive TUI test app",
          "Custom modular TypeScript architecture separating domain and TUI layers.",
          "pnpm lint",
          "pnpm check-types",
          "pnpm test",
          "pnpm build",
          "TypeScript / Node.js",
          "pnpm format",
          "Strict TS with zero any",
          "kebab-case",
          "*.test.ts",
          "Throw typed errors at boundaries.",
        ],
        multiselectAnswers: [["claude", "cursor"]],
        confirmAnswers: [true],
        selectAnswers: ["overwrite", "es"],
        probeInvalidText: {
          "Architecture summary": "   ",
          "Lint / static analysis command": "TBD",
          "Automated test command": "   ",
        },
      });

      const outcome = await runCli(["init"], {
        cwd: targetDir,
        isTTY: true,
        color: true,
        promptAdapter: adapter,
      });

      assert.equal(outcome.exitCode, 0);
      assert.equal(outcome.stderr, "");

      assert.equal(recorded.intros.length, 1);
      const plainIntro = (recorded.intros[0] ?? "").replace(
        /\u001b\[[0-9;]*m/g,
        "",
      );
      assert.match(recorded.intros[0] ?? "", /@carlos-olcina\/ia/);
      assert.match(plainIntro, /@carlos-olcina\/ia\s+v\d+\.\d+\.\d+/);
      assert.doesNotMatch(plainIntro, /provisional/i);
      assert.match(recorded.intros[0] ?? "", /\u001b\[/);
      assert.match(plainIntro, /Multi-Platform SDD Harness CLI/);
      assert.doesNotMatch(plainIntro, /Multi-Platform English SDD Harness CLI/);

      assert.ok(
        recorded.spinnerMessages.some((msg) =>
          msg.startsWith("start:Inspecting"),
        ),
      );
      assert.ok(
        recorded.spinnerMessages.some((msg) => msg.startsWith("start:Writing")),
      );

      assert.equal(recorded.multiselectPrompts.length, 1);
      const platformOptions = recorded.multiselectPrompts[0]?.options ?? [];
      assert.equal(platformOptions.length, AGENT_PLATFORMS.length);
      const claudeOption = platformOptions.find(
        (opt) => opt.value === "claude",
      );
      const cursorOption = platformOptions.find(
        (opt) => opt.value === "cursor",
      );
      assert.match(claudeOption?.hint ?? "", /\(detected\)/);
      assert.doesNotMatch(cursorOption?.hint ?? "", /\(detected\)/);

      const promptMessages = recorded.textPrompts.map(
        (prompt) => prompt.message,
      );
      assert.equal(
        promptMessages.includes("Project description (English)"),
        false,
      );
      assert.equal(
        promptMessages.some((msg) => /\(English\)/i.test(msg)),
        false,
      );
      const nameIdx = promptMessages.indexOf("Project name");
      const descIdx = promptMessages.indexOf("Project description");
      const archIdx = promptMessages.indexOf("Architecture summary");
      assert.ok(nameIdx >= 0);
      assert.equal(descIdx, nameIdx + 1);
      assert.equal(archIdx, descIdx + 1);

      const archPrompt = recorded.textPrompts[archIdx];
      assert.match(archPrompt?.initialValue ?? "", /^tui-demo-app\b/);
      assert.equal(typeof archPrompt?.validateError, "string");
      assert.match(
        String(archPrompt?.validateError ?? ""),
        /must not be empty/i,
      );

      const lintPrompt = recorded.textPrompts.find(
        (prompt) => prompt.message === "Lint / static analysis command",
      );
      const testPrompt = recorded.textPrompts.find(
        (prompt) => prompt.message === "Automated test command",
      );
      assert.equal(typeof lintPrompt?.validateError, "string");
      assert.equal(typeof testPrompt?.validateError, "string");

      assert.equal(recorded.selectPrompts.length, 2);
      assert.equal(recorded.selectPrompts[1]?.message, "SDD output language");
      assert.equal(recorded.selectPrompts[1]?.initialValue, "en");
      assert.deepEqual(recorded.selectPrompts[1]?.options, [
        { value: "en", label: "English" },
        { value: "es", label: "Español" },
      ]);
      assert.deepEqual(
        JSON.parse(readFixtureFile(targetDir, "sdd.config.json")),
        { outputLanguage: "es" },
      );
      assert.equal(recorded.selectPrompts[0]?.initialValue, "merge");
      assert.deepEqual(
        recorded.selectPrompts[0]?.options.map((option) => option.value),
        ["merge", "skip", "overwrite"],
      );
      assert.match(
        recorded.selectPrompts[0]?.options[0]?.hint ?? "",
        /turborepo-agent-rules/,
      );
      assert.match(
        recorded.selectPrompts[0]?.options[2]?.hint ?? "",
        /turborepo-agent-rules/,
      );

      assert.equal(recorded.notes.length, 1);
      const noteText = recorded.notes[0]?.message ?? "";
      assert.match(noteText, /\u001b\[/);
      const plainNote = noteText.replace(/\u001b\[[0-9;]*m/g, "");
      assert.match(plainNote, /\[overwrite\] AGENTS\.md/);

      assert.ok(
        recorded.logs.some(
          (entry) =>
            entry.level === "success" &&
            entry.message.includes("SDD Harness Validation") &&
            entry.message.includes("PASS"),
        ),
      );
      assert.equal(recorded.outros.length, 1);
      const plainOutro = (recorded.outros[0] ?? "").replace(
        /\u001b\[[0-9;]*m/g,
        "",
      );
      const removedAlias = `${"olc"}${"ina"}`;
      const removedAliasPattern = new RegExp(
        `(?<![a-zA-Z0-9-])${removedAlias}(?![a-zA-Z0-9-])`,
      );
      assert.match(plainOutro, /`npx @carlos-olcina\/ia validate`/);
      assert.doesNotMatch(plainOutro, /`olcina-ia validate`/);
      assert.doesNotMatch(plainOutro, removedAliasPattern);

      const finalAgents = readFixtureFile(targetDir, "AGENTS.md");
      assert.match(finalAgents, /<!-- BEGIN:turborepo-agent-rules -->/);
      assert.match(finalAgents, /# Harness Engineering/);
      const finalArch = readFixtureFile(targetDir, "docs/architecture.md");
      assert.match(
        finalArch,
        /Custom modular TypeScript architecture separating domain and TUI layers\./,
      );
      assert.equal(
        fs.existsSync(path.join(targetDir, ".cursor/rules/sdd-leader.mdc")),
        true,
      );
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("defaults interactive conflict resolution to merge when existing configs and root .claude.json are present (R4, R5, R7, R8, R11)", async () => {
    const targetDir = createTempDir("olcina-tui-merge-default-");
    try {
      writeFixtureFile(
        targetDir,
        "package.json",
        JSON.stringify({
          name: "tui-merge-demo",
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
        "AGENTS.md",
        [
          "<!-- BEGIN:turborepo-agent-rules -->",
          "Turbo rules preserved during merge.",
          "<!-- END:turborepo-agent-rules -->",
          "",
          "# Client Repo Notes",
          "",
          "Keep local conventions intact.",
        ].join("\n"),
      );
      writeFixtureFile(
        targetDir,
        ".claude/settings.json",
        JSON.stringify({
          model: "claude-sonnet-4-5",
          env: { TEAM_FLAG: "1" },
          permissions: { allow: ["Read"] },
        }),
      );
      const rawClaudeJson =
        '{\n  "mcpServers": { "local": { "command": "node" } }\n}\n';
      writeFixtureFile(targetDir, ".claude.json", rawClaudeJson);

      const { adapter, recorded } = createScriptedPromptAdapter({
        textAnswers: [
          targetDir,
          "tui-merge-demo",
          "Interactive merge demo",
          "Modular TypeScript service preserving client settings.",
          "pnpm lint",
          "pnpm check-types",
          "pnpm test",
          "pnpm build",
          "TypeScript / Node.js",
          "pnpm format",
          "Strict TS",
          "kebab-case",
          "*.test.ts",
          "Explicit typed errors.",
        ],
        multiselectAnswers: [["claude"]],
        confirmAnswers: [false],
      });

      const outcome = await runCli(["init"], {
        cwd: targetDir,
        isTTY: true,
        color: false,
        promptAdapter: adapter,
      });

      assert.equal(outcome.exitCode, 0);
      assert.equal(recorded.selectPrompts.length, 2);
      assert.equal(recorded.selectPrompts[0]?.initialValue, "merge");
      assert.deepEqual(
        recorded.selectPrompts[0]?.options.map((opt) => opt.value),
        ["merge", "skip", "overwrite"],
      );
      const noteMsg = recorded.notes[0]?.message ?? "";
      assert.match(noteMsg, /\[merge\] AGENTS\.md/);
      assert.match(noteMsg, /\[merge\] \.claude\/settings\.json/);
      assert.match(noteMsg, /\b\d+ merge\b/);

      assert.equal(readFixtureFile(targetDir, ".claude.json"), rawClaudeJson);
      const mergedAgents = readFixtureFile(targetDir, "AGENTS.md");
      assert.match(mergedAgents, /<!-- BEGIN:turborepo-agent-rules -->/);
      assert.match(mergedAgents, /Keep local conventions intact\./);
      assert.match(mergedAgents, /# Harness Engineering/);

      const mergedClaude = JSON.parse(
        readFixtureFile(targetDir, ".claude/settings.json"),
      ) as {
        agent: string;
        model: string;
        env: Record<string, string>;
        permissions: { allow: string[]; deny: string[] };
      };
      assert.equal(mergedClaude.agent, "leader");
      assert.equal(mergedClaude.model, "claude-sonnet-4-5");
      assert.equal(mergedClaude.env.TEAM_FLAG, "1");
      assert.deepEqual(mergedClaude.permissions.allow, ["Read"]);
      assert.ok(
        mergedClaude.permissions.deny.includes("Bash(git push --force*)"),
      );
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("handles interactive add while preserving existing core docs and skipping existing files (R7, R13)", async () => {
    const targetDir = createTempDir("olcina-tui-add-");
    try {
      const initOutcome = await runCli(
        ["init", "--yes", "--root", targetDir, "--platforms", "claude"],
        { isTTY: false, color: false },
      );
      assert.equal(initOutcome.exitCode, 0);

      const existingArch = readFixtureFile(targetDir, "docs/architecture.md");

      const { adapter, recorded } = createScriptedPromptAdapter({
        textAnswers: [targetDir],
        multiselectAnswers: [["gemini"]],
      });

      const addOutcome = await runCli(["add"], {
        cwd: targetDir,
        isTTY: true,
        color: false,
        promptAdapter: adapter,
      });

      assert.equal(addOutcome.exitCode, 0);
      assert.equal(recorded.selectPrompts.length, 0);
      assert.equal(
        readFixtureFile(targetDir, "docs/architecture.md"),
        existingArch,
      );
      assert.equal(fs.existsSync(path.join(targetDir, "GEMINI.md")), true);
      assert.equal(
        fs.existsSync(path.join(targetDir, ".gemini/settings.json")),
        true,
      );
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("prompts for Architecture summary when interactive add runs with missing adapter files (R24, R25)", async () => {
    const targetDir = createTempDir("olcina-tui-add-missing-adapter-");
    try {
      writeFixtureFile(
        targetDir,
        "package.json",
        JSON.stringify({
          name: "add-adapter-app",
          scripts: {
            lint: "eslint .",
            typecheck: "tsc --noEmit",
            test: "node --test",
            build: "tsc",
          },
          devDependencies: { typescript: "^5.8.0" },
        }),
      );

      const { adapter, recorded } = createScriptedPromptAdapter({
        textAnswers: [
          targetDir,
          "add-adapter-app",
          "Service using add command",
          "Clean hexagonal service architecture for add workflow.",
        ],
        multiselectAnswers: [["agents"]],
        confirmAnswers: [false],
        probeInvalidText: {
          "Architecture summary": "",
        },
      });

      const outcome = await runCli(["add"], {
        cwd: targetDir,
        isTTY: true,
        color: false,
        promptAdapter: adapter,
      });

      assert.equal(outcome.exitCode, 0);
      const archPrompt = recorded.textPrompts.find(
        (prompt) => prompt.message === "Architecture summary",
      );
      assert.ok(archPrompt);
      assert.equal(typeof archPrompt.validateError, "string");
      assert.match(
        readFixtureFile(targetDir, "docs/architecture.md"),
        /Clean hexagonal service architecture for add workflow\./,
      );
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("uses npx @carlos-olcina/ia validate hint in interactive validation-error outro (R9)", async () => {
    const targetDir = createTempDir("olcina-tui-val-err-");
    try {
      writeFixtureFile(targetDir, "feature_list.json", "{ broken json");
      const { adapter, recorded } = createScriptedPromptAdapter({
        textAnswers: [targetDir],
        multiselectAnswers: [["agents"]],
        confirmAnswers: [false],
        selectAnswers: ["skip"],
      });

      const outcome = await runCli(["init"], {
        cwd: targetDir,
        isTTY: true,
        color: false,
        promptAdapter: adapter,
      });

      assert.equal(outcome.exitCode, 1);
      assert.equal(recorded.outros.length, 1);
      const errOutro = recorded.outros[0] ?? "";
      const removedAlias = `${"olc"}${"ina"}`;
      const removedAliasPattern = new RegExp(
        `(?<![a-zA-Z0-9-])${removedAlias}(?![a-zA-Z0-9-])`,
      );
      assert.match(
        errOutro,
        /@carlos-olcina\/ia finished with validation errors/,
      );
      assert.match(errOutro, /`npx @carlos-olcina\/ia validate`/);
      assert.doesNotMatch(errOutro, /`olcina-ia validate`/);
      assert.doesNotMatch(errOutro, removedAliasPattern);
    } finally {
      removeTempDir(targetDir);
    }
  });

  it("cancels cleanly via CTRL+C (isCancel) at any prompt stage with exit code 1 and zero filesystem writes (R6)", async () => {
    const cancelCases: readonly {
      readonly name: string;
      readonly answers: Parameters<typeof createScriptedPromptAdapter>[0];
      readonly prePopulateExisting: boolean;
    }[] = [
      {
        name: "cancel on target directory",
        answers: { textAnswers: [CANCEL_TOKEN] },
        prePopulateExisting: false,
      },
      {
        name: "cancel on platform multiselect",
        answers: { multiselectAnswers: [CANCEL_TOKEN] },
        prePopulateExisting: false,
      },
      {
        name: "cancel on architecture summary",
        answers: {
          multiselectAnswers: [["agents"]],
          textAnswers: [undefined, "my-app", "desc", CANCEL_TOKEN].map((v) =>
            v === undefined ? "." : v,
          ),
        },
        prePopulateExisting: false,
      },
      {
        name: "cancel on verification command",
        answers: {
          multiselectAnswers: [["agents"]],
          textAnswers: [
            undefined,
            "my-app",
            "desc",
            "Modular architecture summary.",
            CANCEL_TOKEN,
          ].map((v) => (v === undefined ? "." : v)),
        },
        prePopulateExisting: false,
      },
      {
        name: "cancel on SDD language select",
        answers: {
          multiselectAnswers: [["agents"]],
          confirmAnswers: [false],
          selectAnswers: [CANCEL_TOKEN],
        },
        prePopulateExisting: false,
      },
      {
        name: "cancel on conflict resolution select",
        answers: {
          multiselectAnswers: [["agents"]],
          confirmAnswers: [false],
          selectAnswers: [CANCEL_TOKEN],
        },
        prePopulateExisting: true,
      },
    ];

    for (const testCase of cancelCases) {
      const targetDir = createTempDir("olcina-tui-cancel-");
      try {
        if (testCase.prePopulateExisting) {
          writeFixtureFile(targetDir, "AGENTS.md", "# Existing AGENTS\n");
        }
        const before = snapshotDirectoryTree(targetDir);

        const resolvedText = testCase.answers.textAnswers?.map((item) =>
          item === "." ? targetDir : item,
        ) ?? [targetDir];

        const { adapter, recorded } = createScriptedPromptAdapter({
          ...testCase.answers,
          textAnswers: resolvedText,
        });

        const outcome = await runCli(["init"], {
          cwd: targetDir,
          isTTY: true,
          color: false,
          promptAdapter: adapter,
        });

        assert.equal(
          outcome.exitCode,
          1,
          `Expected exitCode 1 for ${testCase.name}`,
        );
        assert.equal(outcome.stderr, "");
        assert.equal(recorded.cancels.length, 1);

        const after = snapshotDirectoryTree(targetDir);
        assert.deepEqual(
          [...after.entries()],
          [...before.entries()],
          `Filesystem changed after cancellation in case: ${testCase.name}`,
        );
      } finally {
        removeTempDir(targetDir);
      }
    }
  });
});
