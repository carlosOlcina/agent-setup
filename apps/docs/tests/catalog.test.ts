import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  getGuide,
  getPlatformGuide,
  guides,
  searchGuides,
} from "../lib/catalog.ts";
import { formatGuideMarkdown } from "../lib/format-guide.ts";
import { PLATFORM_IDS } from "../lib/const/platforms.const.ts";

test("R7 R11 R15: searches normalized catalog entries and returns no matches for unknown text", () => {
  const results = searchGuides("   DRY   RUN  ");
  assert.ok(results.some((result) => result.id === "cli-reference"));
  assert.equal(
    new Set(results.map((result) => result.id)).size,
    results.length,
  );
  for (const result of results) {
    assert.ok(result.title && result.summary);
    assert.equal(result.path, `/docs/guides/${result.id}`);
  }
  assert.deepEqual(searchGuides("zqxw-not-in-catalog"), []);
  assert.deepEqual(searchGuides("  "), []);
});

test("R8 R10 R14 R15: exact lookup and formatter use the registered public content", () => {
  const guide = getGuide("getting-started");
  assert.ok(guide);
  const markdown = formatGuideMarkdown(guide);
  assert.match(markdown, /^# Getting started/);
  assert.ok(markdown.includes(guide.summary));
  assert.ok(markdown.includes("npx @carlos-olcina/ia init"));
  assert.ok(markdown.includes("## Prerequisites"));
  assert.ok(
    markdown.includes(
      "[Understand the SDD workflow](/docs/guides/sdd-workflow)",
    ),
  );
  assert.equal(getGuide("../../AGENTS.md"), undefined);
  assert.equal(getGuide("missing"), undefined);
  assert.equal(new Set(guides.map((entry) => entry.id)).size, guides.length);
});

test("R12: public core guides document the CLI help options and SDD concepts", () => {
  const markdown = guides.map(formatGuideMarkdown).join("\n");
  const help = readFileSync(
    new URL(
      "../../../packages/cli/src/const/help-text.const.ts",
      import.meta.url,
    ),
    "utf8",
  );
  for (const flag of help.match(/--[a-z-]+/g) ?? [])
    assert.ok(markdown.includes(flag), flag);
  for (const term of [
    "Node.js 24",
    "init",
    "add",
    "validate",
    "ConfigConflictError",
    "sdd.config.json",
    "spec_author",
    "reviewer",
    "commiter",
    "spec_ready",
    "approval",
  ]) {
    assert.ok(markdown.includes(term), term);
  }
});

test("R9 R13: all nine platform guides include the documented project files and installation commands", () => {
  const expectedFiles = {
    agents: ".agents/rules/sdd-leader.md",
    claude: ".claude/settings.json",
    codex: ".codex/config.toml",
    gemini: ".gemini/settings.json",
    opencode: ".opencode/opencode.json",
    dsh: ".dsh/cordis.patch.yml",
    junie: ".junie/config.json",
    cursor: ".cursor/rules/sdd-leader.mdc",
    github: ".github/copilot-instructions.md",
  };
  assert.equal(PLATFORM_IDS.length, 9);
  for (const platform of PLATFORM_IDS) {
    const guide = getPlatformGuide(platform);
    const markdown = formatGuideMarkdown(guide);
    assert.equal(guide.id, `platform-${platform}`);
    assert.ok(
      markdown.includes(`npx @carlos-olcina/ia init --platforms ${platform}`),
    );
    assert.ok(
      markdown.includes(`npx @carlos-olcina/ia add --platforms ${platform}`),
    );
    assert.ok(markdown.includes(expectedFiles[platform]));
    assert.ok(markdown.includes("leader"));
  }
  assert.match(
    getPlatformGuide("agents").title,
    /Antigravity.*universal .agents standard/,
  );
});
