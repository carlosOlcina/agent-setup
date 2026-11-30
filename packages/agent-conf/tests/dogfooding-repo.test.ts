import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  AGENT_PLATFORMS,
  formatValidationReport,
  runCli,
  validateHarness,
} from "@repo/agent-conf";
import { PACKAGE_ROOT, REPO_ROOT } from "./helpers.ts";

const SPANISH_RESIDUAL_PATTERN =
  /[¡¿áéíóúñüÁÉÍÓÚÑÜ]|\b(Configuracion|arnes|Sesión|Bitácora|Arquitectura|Convenciones|Verificación|Pendiente de configurar)\b/i;

describe("Olcina-IA full 9-platform English dogfooding and documentation", () => {
  it("synchronizes all 9 dot-prefixed platforms plus root entry files and passes canonical project validation while preserving Turborepo managed block (R20)", () => {
    const rootAgentsMd = fs.readFileSync(
      path.join(REPO_ROOT, "AGENTS.md"),
      "utf8",
    );
    assert.match(rootAgentsMd, /<!-- BEGIN:turborepo-agent-rules -->/);
    assert.match(rootAgentsMd, /<!-- END:turborepo-agent-rules -->/);

    for (const entryFile of ["CLAUDE.md", "GEMINI.md", "CHECKPOINTS.md"]) {
      assert.equal(
        fs.existsSync(path.join(REPO_ROOT, entryFile)),
        true,
        `Missing synchronized root entry file: ${entryFile}`,
      );
    }

    for (const platform of AGENT_PLATFORMS) {
      assert.equal(
        fs.existsSync(path.join(REPO_ROOT, `.${platform}`)),
        true,
        `Missing synchronized dot-prefixed platform directory: .${platform}`,
      );
    }

    const removedAgents = [
      ".agents/agents/secure-auditer.md",
      ".agents/agents/skill-generator.md",
      ".claude/agents/secure-auditer.md",
      ".claude/agents/skill-generator.md",
      ".codex/agents/secure-auditer.toml",
      ".codex/agents/skill-generator.toml",
    ];
    for (const relPath of removedAgents) {
      assert.equal(
        fs.existsSync(path.join(REPO_ROOT, relPath)),
        false,
        `Excluded agent should not exist: ${relPath}`,
      );
    }

    const result = validateHarness({
      rootDir: REPO_ROOT,
      mode: "project",
      canonicalTemplateRoot: PACKAGE_ROOT,
    });
    assert.equal(result.valid, true, formatValidationReport(result));
    assert.equal(result.summary.errorCount, 0);
    assert.equal(result.summary.warningCount, 0);
    assert.deepEqual(result.summary.checkedPlatforms, AGENT_PLATFORMS);
    assert.equal(
      result.issues.some((issue) => issue.code === "NON_ENGLISH_CONTENT"),
      false,
    );

    const cliResult = runCli([
      "--mode",
      "project",
      "--root",
      REPO_ROOT,
      "--canonical-root",
      PACKAGE_ROOT,
    ]);
    assert.equal(cliResult.exitCode, 0, cliResult.stdout + cliResult.stderr);
    assert.match(
      cliResult.stdout,
      /Platforms: agents, claude, codex, gemini, opencode, dsh, junie, cursor, github/,
    );
  });

  it("documents all 9 dot-free platforms, default leader configuration, and platforms / --platforms options in English in docs/architecture.md and packages/agent-conf/README.md (R21)", () => {
    const archDoc = fs.readFileSync(
      path.join(REPO_ROOT, "docs/architecture.md"),
      "utf8",
    );
    const readmeDoc = fs.readFileSync(
      path.join(PACKAGE_ROOT, "README.md"),
      "utf8",
    );

    for (const doc of [
      { name: "docs/architecture.md", content: archDoc },
      { name: "packages/agent-conf/README.md", content: readmeDoc },
    ]) {
      assert.doesNotMatch(
        doc.content,
        SPANISH_RESIDUAL_PATTERN,
        `${doc.name} must be authored strictly in English`,
      );
      for (const platform of AGENT_PLATFORMS) {
        assert.ok(
          doc.content.includes(`${platform}/`),
          `${doc.name} must document dot-free directory "${platform}/"`,
        );
      }
      assert.match(doc.content, /\bleader\b/);
      assert.match(doc.content, /--platforms/);
      assert.match(doc.content, /\bplatforms\b/);
    }
  });

  it("keeps workspace test task and English docs/progress coherent across Olcina-IA (R20)", () => {
    const rootPkg = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"),
    ) as { scripts?: Record<string, string> };
    assert.equal(rootPkg.scripts?.test, "turbo run test");

    const turboJson = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, "turbo.json"), "utf8"),
    ) as {
      tasks?: {
        build?: { outputs?: string[] };
        test?: { dependsOn?: string[] };
      };
    };
    assert.ok(turboJson.tasks?.build?.outputs?.includes("dist/**"));
    assert.deepEqual(turboJson.tasks?.test?.dependsOn, ["build", "^build"]);

    const agentConfPkg = JSON.parse(
      fs.readFileSync(path.join(PACKAGE_ROOT, "package.json"), "utf8"),
    ) as { scripts?: Record<string, string> };
    assert.equal(agentConfPkg.scripts?.test, "node --test");

    const currentProgress = fs.readFileSync(
      path.join(REPO_ROOT, "progress/current.md"),
      "utf8",
    );
    const historyProgress = fs.readFileSync(
      path.join(REPO_ROOT, "progress/history.md"),
      "utf8",
    );
    assert.match(currentProgress, /^# Current Session/m);
    assert.match(historyProgress, /^# Historical Log/m);
    assert.doesNotMatch(currentProgress, SPANISH_RESIDUAL_PATTERN);
    assert.doesNotMatch(historyProgress, SPANISH_RESIDUAL_PATTERN);
  });
});
