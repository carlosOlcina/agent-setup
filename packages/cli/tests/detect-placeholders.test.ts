import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  ADAPTER_PLACEHOLDER_KEYS,
  buildDefaultAdapterValues,
  detectProjectContext,
  renderTemplateString,
  TemplateResolutionError,
  validateVerificationCommand,
} from "@carlos-olcina/ia";
import {
  CLI_PACKAGE_ROOT,
  createTempDir,
  removeTempDir,
  writeFixtureFile,
} from "./helpers.ts";

describe("project auto-detection and 30-key placeholder resolution", () => {
  it("detects Node TypeScript, Python, Go, Rust, empty, and non-existent repositories (R8)", () => {
    const nodeDir = createTempDir("olcina-detect-node-");
    const pyDir = createTempDir("olcina-detect-py-");
    const goDir = createTempDir("olcina-detect-go-");
    const rustDir = createTempDir("olcina-detect-rust-");
    const emptyDir = createTempDir("olcina-detect-empty-");
    const nonExistentDir = path.join(emptyDir, "not-created-yet");

    try {
      writeFixtureFile(
        nodeDir,
        "package.json",
        JSON.stringify({
          name: "acme-web",
          description: "Acme TS workspace",
          scripts: {
            lint: "eslint .",
            "check-types": "tsc --noEmit",
            test: "node --test",
            build: "tsc -p tsconfig.build.json",
            format: "prettier --write .",
          },
          devDependencies: { typescript: "^5.8.0" },
        }),
      );
      writeFixtureFile(nodeDir, "pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
      writeFixtureFile(nodeDir, "tsconfig.json", "{}\n");
      writeFixtureFile(nodeDir, "src/index.ts", "export const ok = true;\n");
      writeFixtureFile(
        nodeDir,
        "AGENTS.md",
        "<!-- BEGIN:turborepo-agent-rules -->\nTurbo\n<!-- END:turborepo-agent-rules -->\n",
      );
      writeFixtureFile(
        nodeDir,
        ".claude/settings.json",
        '{"agent":"leader"}\n',
      );
      writeFixtureFile(
        nodeDir,
        ".github/workflows/ci.yml",
        "name: ci\non: push\n",
      );

      const nodeDetection = detectProjectContext(nodeDir);
      assert.equal(nodeDetection.stack, "node-ts");
      assert.equal(nodeDetection.packageManager, "pnpm");
      assert.equal(nodeDetection.projectName, "acme-web");
      assert.equal(nodeDetection.projectDescription, "Acme TS workspace");
      assert.deepEqual(nodeDetection.existingPlatforms, ["claude"]);
      assert.equal(nodeDetection.agentsManagedBlocks.length, 1);
      assert.equal(
        nodeDetection.agentsManagedBlocks[0]?.id,
        "turborepo-agent-rules",
      );
      assert.equal(nodeDetection.suggestedCommands.lint, "pnpm lint");
      assert.equal(
        nodeDetection.suggestedCommands.typecheck,
        "pnpm check-types",
      );
      assert.equal(nodeDetection.suggestedCommands.test, "pnpm test");
      assert.equal(nodeDetection.suggestedCommands.build, "pnpm build");
      assert.equal(nodeDetection.suggestedCommands.format, "pnpm format");
      assert.match(nodeDetection.directoryTree, /src\//);

      writeFixtureFile(
        pyDir,
        "pyproject.toml",
        '[project]\nname = "py-svc"\ndescription = "Python API"\n',
      );
      const pyDetection = detectProjectContext(pyDir);
      assert.equal(pyDetection.stack, "python");
      assert.equal(pyDetection.projectName, "py-svc");
      assert.equal(pyDetection.projectDescription, "Python API");
      assert.equal(pyDetection.suggestedCommands.lint, "ruff check .");
      assert.equal(pyDetection.suggestedCommands.test, "pytest");

      writeFixtureFile(
        goDir,
        "go.mod",
        "module github.com/example/go-svc\n\ngo 1.24\n",
      );
      const goDetection = detectProjectContext(goDir);
      assert.equal(goDetection.stack, "go");
      assert.equal(goDetection.projectName, "go-svc");
      assert.equal(goDetection.suggestedCommands.test, "go test ./...");

      writeFixtureFile(
        rustDir,
        "Cargo.toml",
        '[package]\nname = "rust-worker"\ndescription = "Rust worker"\n',
      );
      const rustDetection = detectProjectContext(rustDir);
      assert.equal(rustDetection.stack, "rust");
      assert.equal(rustDetection.projectName, "rust-worker");
      assert.equal(rustDetection.suggestedCommands.test, "cargo test");

      const emptyDetection = detectProjectContext(emptyDir);
      assert.equal(emptyDetection.stack, "generic");
      assert.equal(emptyDetection.packageManager, "none");
      assert.equal(emptyDetection.projectName, path.basename(emptyDir));
      assert.equal(
        emptyDetection.projectDescription,
        "Project managed with multi-agent Spec Driven Development (SDD) harness.",
      );
      assert.doesNotMatch(emptyDetection.projectDescription, /\bEnglish\b/);

      const futureDetection = detectProjectContext(nonExistentDir);
      assert.equal(futureDetection.projectName, "not-created-yet");
      assert.equal(futureDetection.existingPlatforms.length, 0);
    } finally {
      removeTempDir(nodeDir);
      removeTempDir(pyDir);
      removeTempDir(goDir);
      removeTempDir(rustDir);
      removeTempDir(emptyDir);
    }
  });

  it("resolves all 30 placeholder keys and safely JSON-escapes feature_list.json without residual markers (R9)", () => {
    const tempDir = createTempDir("olcina-placeholders-");
    try {
      const detection = detectProjectContext(tempDir);
      const values = buildDefaultAdapterValues(detection, {
        PROJECT_NAME: 'Acme "Quoted" \\App',
        PROJECT_DESCRIPTION: 'Line one "quoted"\nLine two',
        PROJECT_ARCHITECTURE_SUMMARY:
          "Layered architecture separating domain modules from adapters.",
      });

      assert.equal(values.CODE_LANGUAGE, "English");
      assert.equal(values.DOCS_LANGUAGE, "strictly in English");
      assert.equal(
        values.PROJECT_ARCHITECTURE_SUMMARY,
        "Layered architecture separating domain modules from adapters.",
      );

      assert.equal(ADAPTER_PLACEHOLDER_KEYS.length, 30);
      for (const key of ADAPTER_PLACEHOLDER_KEYS) {
        assert.equal(
          values[key].trim().length > 0,
          true,
          `Expected non-empty resolved value for ${key}`,
        );
      }

      const templatesDir = path.join(CLI_PACKAGE_ROOT, "dist/templates");
      for (const rel of [
        "docs/architecture.md",
        "docs/conventions.md",
        "docs/verification.md",
        "feature_list.json",
      ]) {
        const raw = fs.readFileSync(path.join(templatesDir, rel), "utf8");
        const rendered = renderTemplateString(raw, values, {
          jsonEscape: rel.endsWith(".json"),
        });
        assert.doesNotMatch(rendered, /\{\{[A-Z0-9_]+\}\}/);
        assert.doesNotMatch(rendered, /TODO\(agent-conf\)/);
        if (rel === "feature_list.json") {
          const parsed = JSON.parse(rendered) as {
            project: string;
            description: string;
          };
          assert.equal(parsed.project, 'Acme "Quoted" \\App');
          assert.equal(parsed.description, 'Line one "quoted"\nLine two');
        }
      }
    } finally {
      removeTempDir(tempDir);
    }
  });

  it("rejects empty or pending verification commands and unknown/residual placeholders (R9, R10)", () => {
    const tempDir = createTempDir("olcina-invalid-cmds-");
    try {
      const detection = detectProjectContext(tempDir);

      for (const badCmd of [
        "",
        "   ",
        "pending configuration",
        "not configured",
        "TBD",
        "todo",
        "N/A",
        "---",
        "`npm test`",
        "npm test\necho hi",
      ]) {
        const validationMsg = validateVerificationCommand(badCmd, "Test");
        assert.equal(
          typeof validationMsg,
          "string",
          `Expected rejection for "${badCmd}"`,
        );

        assert.throws(
          () =>
            buildDefaultAdapterValues(detection, {
              TEST_COMMAND: badCmd,
            }),
          TemplateResolutionError,
        );
      }

      assert.equal(validateVerificationCommand("pnpm test", "Test"), undefined);

      const validValues = buildDefaultAdapterValues(detection);
      assert.throws(
        () => renderTemplateString("Hello {{UNKNOWN_KEY}}", validValues),
        TemplateResolutionError,
      );
      assert.throws(
        () => renderTemplateString("TODO(agent-conf)", validValues),
        TemplateResolutionError,
      );
    } finally {
      removeTempDir(tempDir);
    }
  });
});
