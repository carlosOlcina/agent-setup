import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { it } from "node:test";
import {
  addPlatforms,
  AGENT_PLATFORMS,
  ConfigConflictError,
  initHarness,
  runCli,
} from "@carlos-olcina/ia";
import {
  createScriptedPromptAdapter,
  createTempDir,
  readFixtureFile,
  removeTempDir,
  snapshotDirectoryTree,
  writeFixtureFile,
} from "./helpers.ts";

it("persists English by default and gives every installed role the Spanish instruction (R2, R3, R5)", async () => {
  const rootDir = createTempDir("olcina-language-");
  try {
    const defaults = await initHarness({ rootDir, platforms: AGENT_PLATFORMS });
    assert.equal(defaults.validation?.valid, true);
    assert.deepEqual(JSON.parse(readFixtureFile(rootDir, "sdd.config.json")), {
      outputLanguage: "en",
    });
    const spanish = await initHarness({
      rootDir,
      platforms: AGENT_PLATFORMS,
      outputLanguage: "es",
    });
    assert.equal(spanish.validation?.valid, true);
    assert.deepEqual(JSON.parse(readFixtureFile(rootDir, "sdd.config.json")), {
      outputLanguage: "es",
    });

    for (const platform of AGENT_PLATFORMS) {
      if (platform === "dsh") continue;
      const directory = `.${platform}/agents`;
      const files = fs.readdirSync(path.join(rootDir, directory));
      assert.equal(files.length, 5);
      for (const file of files) {
        assert.match(
          readFixtureFile(rootDir, `${directory}/${file}`),
          /sdd\.config\.json.*write all workflow prose in Spanish/,
        );
      }
    }
    assert.equal(
      readFixtureFile(rootDir, ".dsh/cordis.patch.yml").match(
        /write all workflow prose in Spanish/g,
      )?.length,
      5,
    );
  } finally {
    removeTempDir(rootDir);
  }
});

it("upgrades legacy instructions non-destructively and rejects a conflicting skip or add (R3, R4, R8, R10)", async () => {
  const rootDir = createTempDir("olcina-language-merge-");
  try {
    await initHarness({ rootDir, platforms: ["claude"] });
    const agent = ".claude/agents/leader.md";
    writeFixtureFile(
      rootDir,
      agent,
      readFixtureFile(rootDir, agent)
        .split("\n")
        .filter((line) => !line.includes("sdd.config.json"))
        .join("\n"),
    );
    writeFixtureFile(
      rootDir,
      "AGENTS.md",
      readFixtureFile(rootDir, "AGENTS.md").split(
        "\n## SDD Output Language",
      )[0] +
        "\n\n<!-- BEGIN:client-rules -->\nClient instructions.\n<!-- END:client-rules -->\n",
    );
    writeFixtureFile(
      rootDir,
      "progress/history.md",
      "# History\n\nA local history entry.\n",
    );
    writeFixtureFile(rootDir, "specs/local-note.md", "# Local spec note\n");
    const settings = { agent: "leader", env: { LOCAL: "yes" } };
    writeFixtureFile(
      rootDir,
      ".claude/settings.json",
      JSON.stringify(settings),
    );

    const before = snapshotDirectoryTree(rootDir);
    await assert.rejects(
      initHarness({
        rootDir,
        platforms: ["agents"],
        outputLanguage: "es",
        conflictPolicy: "skip",
      }),
      (error: unknown) =>
        error instanceof ConfigConflictError &&
        error.conflicts.some((conflict) => conflict.filePath === agent),
    );
    assert.deepEqual(snapshotDirectoryTree(rootDir), before);

    const result = await initHarness({
      rootDir,
      platforms: ["agents"],
      outputLanguage: "es",
    });
    assert.equal(result.validation?.valid, true);
    assert.match(
      readFixtureFile(rootDir, agent),
      /write all workflow prose in Spanish/,
    );
    assert.match(readFixtureFile(rootDir, "AGENTS.md"), /Client instructions/);
    assert.match(
      readFixtureFile(rootDir, "progress/history.md"),
      /A local history entry/,
    );
    assert.equal(
      readFixtureFile(rootDir, "specs/local-note.md"),
      "# Local spec note\n",
    );
    assert.deepEqual(
      JSON.parse(readFixtureFile(rootDir, ".claude/settings.json")),
      settings,
    );

    for (const guide of ["AGENTS.md", "docs/specs.md", "docs/conventions.md"]) {
      writeFixtureFile(
        rootDir,
        guide,
        readFixtureFile(rootDir, guide).replace(/\r?\n/g, "\r\n"),
      );
    }
    const added = await addPlatforms({
      rootDir,
      platforms: ["codex"],
      conflictPolicy: "skip",
    });
    assert.equal(added.validation?.valid, true);
    assert.deepEqual(JSON.parse(readFixtureFile(rootDir, "sdd.config.json")), {
      outputLanguage: "es",
    });
    assert.match(
      readFixtureFile(rootDir, ".codex/agents/leader.toml"),
      /write all workflow prose in Spanish/,
    );
    await assert.rejects(
      addPlatforms({ rootDir, platforms: ["dsh"], outputLanguage: "en" }),
      ConfigConflictError,
    );
  } finally {
    removeTempDir(rootDir);
  }
});

it("migrates the former Gemini and Copilot entry instructions even when their platforms are not selected (R5, R10)", async () => {
  const rootDir = createTempDir("olcina-language-entry-");
  try {
    await initHarness({ rootDir, platforms: ["gemini", "github"] });
    const entries = [
      {
        file: "GEMINI.md",
        prior: "authors English EARS specs",
        current: "authors EARS specs in the effective output language",
      },
      {
        file: ".github/copilot-instructions.md",
        prior: "authors English EARS specifications",
        current: "authors EARS specifications in the effective output language",
      },
    ];
    const localInstructions =
      "\n## Local Workflow\n\nUse the team checklist before requesting review.\n";
    for (const { file, prior, current } of entries) {
      const currentEntry = readFixtureFile(rootDir, file);
      assert.ok(currentEntry.includes(current));
      const legacy = currentEntry.replace(current, prior) + localInstructions;
      writeFixtureFile(rootDir, file, legacy.replace(/\r?\n/g, "\r\n"));
    }

    const before = snapshotDirectoryTree(rootDir);
    await assert.rejects(
      initHarness({
        rootDir,
        platforms: ["agents"],
        outputLanguage: "es",
        conflictPolicy: "skip",
      }),
      (error: unknown) =>
        error instanceof ConfigConflictError &&
        entries.every(({ file }) =>
          error.conflicts.some((conflict) => conflict.filePath === file),
        ),
    );
    assert.deepEqual(snapshotDirectoryTree(rootDir), before);

    const merged = await initHarness({
      rootDir,
      platforms: ["agents"],
      outputLanguage: "es",
    });
    assert.equal(merged.validation?.valid, true);
    for (const { file, prior, current } of entries) {
      const entry = readFixtureFile(rootDir, file);
      assert.ok(entry.includes(current));
      assert.ok(!entry.includes(prior));
      assert.ok(entry.replace(/\r?\n/g, "\n").endsWith(localInstructions));
    }
    assert.deepEqual(JSON.parse(readFixtureFile(rootDir, "sdd.config.json")), {
      outputLanguage: "es",
    });
  } finally {
    removeTempDir(rootDir);
  }
});

it("honors the saved prompt default and does not change it during preview (R2, R9)", async () => {
  const rootDir = createTempDir("olcina-language-preview-");
  try {
    await initHarness({ rootDir, platforms: ["claude"], outputLanguage: "es" });
    const before = snapshotDirectoryTree(rootDir);
    const { adapter, recorded } = createScriptedPromptAdapter({
      multiselectAnswers: [["claude"]],
      selectAnswers: ["merge", "en"],
    });
    const preview = await runCli(["init", "--dry-run"], {
      cwd: rootDir,
      isTTY: true,
      color: false,
      promptAdapter: adapter,
    });
    assert.equal(preview.exitCode, 0);
    assert.equal(
      recorded.selectPrompts.find(
        (prompt) => prompt.message === "SDD output language",
      )?.initialValue,
      "es",
    );
    assert.deepEqual(snapshotDirectoryTree(rootDir), before);
  } finally {
    removeTempDir(rootDir);
  }
});

it("rejects a malformed or non-regular saved configuration before writes (R8)", async () => {
  const rootDir = createTempDir("olcina-language-invalid-");
  try {
    for (const bad of ["{", "{}", '{"outputLanguage":"unknown"}']) {
      writeFixtureFile(rootDir, "sdd.config.json", bad);
      const before = snapshotDirectoryTree(rootDir);
      await assert.rejects(
        initHarness({ rootDir, platforms: ["agents"] }),
        /sdd\.config\.json/,
      );
      assert.deepEqual(snapshotDirectoryTree(rootDir), before);
    }
    fs.unlinkSync(path.join(rootDir, "sdd.config.json"));
    fs.mkdirSync(path.join(rootDir, "sdd.config.json"));
    await assert.rejects(
      initHarness({ rootDir, platforms: ["agents"] }),
      /sdd\.config\.json.*regular file/,
    );
    assert.equal(fs.existsSync(path.join(rootDir, "AGENTS.md")), false);
  } finally {
    removeTempDir(rootDir);
  }
});
