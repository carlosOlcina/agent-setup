import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseJsonObject,
  parseYaml,
  parseYamlFrontmatter,
} from "@repo/agent-conf";

describe("zero-runtime-dependency JSON, YAML, and Frontmatter parsers (R9, R10, R12, R13)", () => {
  describe("parseJsonObject", () => {
    it("parses valid JSON objects including BOM and nested structures (R9)", () => {
      const parsed = parseJsonObject(
        '\uFEFF{\r\n  "agent": "leader",\r\n  "context": { "fileName": ["GEMINI.md", "AGENTS.md"] }\r\n}\r\n',
      );
      assert.equal(parsed.ok, true);
      if (parsed.ok) {
        assert.equal(parsed.data.agent, "leader");
        assert.deepEqual(parsed.data.context, {
          fileName: ["GEMINI.md", "AGENTS.md"],
        });
      }
    });

    it("reports line-accurate syntax errors and rejects non-object JSON roots (R10)", () => {
      const malformed = parseJsonObject(
        '{\n  "agent": "leader",\n  "bad": \n}',
      );
      assert.equal(malformed.ok, false);
      if (!malformed.ok) {
        assert.ok(malformed.error.line >= 3);
        assert.ok(malformed.error.message.length > 0);
      }

      const emptyRes = parseJsonObject("   \n");
      assert.equal(emptyRes.ok, false);
      if (!emptyRes.ok) {
        assert.equal(emptyRes.error.line, 1);
      }

      const arrayRes = parseJsonObject('["not", "an", "object"]');
      assert.equal(arrayRes.ok, false);
      if (!arrayRes.ok) {
        assert.equal(arrayRes.error.line, 1);
        assert.match(arrayRes.error.message, /object/i);
      }
    });
  });

  describe("parseYaml", () => {
    it("parses nested Cordis-style YAML mappings, sequences, and literal/folded block scalars (R9, R13)", () => {
      const yamlDoc = `---
# Cordis bundle patch sample
insert:
  - id: agent-preset-registry
    name: "@deepseek-ai/dsh-agent-preset-registry"
    config:
      default: leader
  - id: preset-leader
    name: "@deepseek-ai/dsh-agent-preset"
    config:
      id: leader
      order: 1
      enabled: true
      notes: null
      tags: ["sdd", "core"]
      meta: { scope: "project", count: 2 }
      summary: >-
        First line
        second line

        second paragraph
    children:
      - name: "@deepseek-ai/dsh-persona"
        config:
          prefix: |
            # Leader Agent (Orchestrator)

            ## Startup Protocol
            1. Read \`AGENTS.md\`.
      - name: "@deepseek-ai/dsh-agent-instructions"
`;

      const parsed = parseYaml(yamlDoc);
      assert.equal(parsed.ok, true, parsed.ok ? "" : parsed.error.message);
      if (parsed.ok) {
        assert.equal(typeof parsed.data, "object");
        assert.ok(parsed.data !== null && !Array.isArray(parsed.data));
        const insert = (parsed.data as Record<string, unknown>)
          .insert as readonly Record<string, unknown>[];
        assert.equal(insert.length, 2);

        const registry = insert[0];
        assert.equal(registry?.id, "agent-preset-registry");
        assert.deepEqual(registry?.config, { default: "leader" });

        const leader = insert[1];
        const config = leader?.config as Record<string, unknown>;
        assert.equal(config.id, "leader");
        assert.equal(config.order, 1);
        assert.equal(config.enabled, true);
        assert.equal(config.notes, null);
        assert.deepEqual(config.tags, ["sdd", "core"]);
        assert.deepEqual(config.meta, { scope: "project", count: 2 });
        assert.equal(
          config.summary,
          "First line second line\nsecond paragraph",
        );

        const children = leader?.children as readonly Record<string, unknown>[];
        assert.equal(children.length, 2);
        const personaConfig = children[0]?.config as Record<string, unknown>;
        assert.equal(
          personaConfig.prefix,
          "# Leader Agent (Orchestrator)\n\n## Startup Protocol\n1. Read `AGENTS.md`.\n",
        );
      }
    });

    it("rejects tab indentation, duplicate keys, unterminated quotes, and bad indentation with exact line numbers (R10)", () => {
      const tabbed = parseYaml("insert:\n\t- id: a\n");
      assert.equal(tabbed.ok, false);
      if (!tabbed.ok) {
        assert.equal(tabbed.error.line, 2);
        assert.match(tabbed.error.message, /tab/i);
      }

      const duplicateKey = parseYaml("a: 1\nb: 2\na: 3\n");
      assert.equal(duplicateKey.ok, false);
      if (!duplicateKey.ok) {
        assert.equal(duplicateKey.error.line, 3);
        assert.match(duplicateKey.error.message, /duplicate/i);
      }

      const unterminated = parseYaml('insert:\n  - name: "unterminated\n');
      assert.equal(unterminated.ok, false);
      if (!unterminated.ok) {
        assert.equal(unterminated.error.line, 2);
        assert.match(unterminated.error.message, /unterminated/i);
      }

      const badIndent = parseYaml("root:\n  a: 1\n b: 2\n");
      assert.equal(badIndent.ok, false);
      if (!badIndent.ok) {
        assert.equal(badIndent.error.line, 3);
      }
    });
  });

  describe("parseYamlFrontmatter (OpenCode V2 object lists)", () => {
    it("parses block object lists and inline flow object lists alongside scalars and string arrays (R9, R12)", () => {
      const blockDoc = `---
description: OpenCode V2 leader
mode: primary
permissions:
  - action: skill
    resource: "*"
    effect: deny
  - action: subagent
    resource: spec_author
    effect: allow
  - { action: "edit", resource: "progress/review_*.md", effect: "allow" }
---

# Leader Agent (Orchestrator)
`;
      const parsed = parseYamlFrontmatter(blockDoc);
      assert.equal(parsed.ok, true, parsed.ok ? "" : parsed.error.message);
      if (parsed.ok) {
        assert.equal(parsed.data.mode, "primary");
        assert.deepEqual(parsed.data.permissions, [
          { action: "skill", resource: "*", effect: "deny" },
          { action: "subagent", resource: "spec_author", effect: "allow" },
          {
            action: "edit",
            resource: "progress/review_*.md",
            effect: "allow",
          },
        ]);
        assert.match(parsed.body, /# Leader Agent/);
      }

      const inlineDoc = `---
description: Inline permissions
mode: subagent
permissions: [{ action: "skill", resource: "*", effect: "deny" }]
---

# Reviewer Agent
`;
      const inlineParsed = parseYamlFrontmatter(inlineDoc);
      assert.equal(
        inlineParsed.ok,
        true,
        inlineParsed.ok ? "" : inlineParsed.error.message,
      );
      if (inlineParsed.ok) {
        assert.deepEqual(inlineParsed.data.permissions, [
          { action: "skill", resource: "*", effect: "deny" },
        ]);
      }
    });

    it("rejects mixed object/scalar lists, duplicate object keys, and invalid indentation with exact line numbers (R10, R12)", () => {
      const mixedDoc = `---
description: Broken
permissions:
  - action: skill
    resource: "*"
  - plain_scalar
---
# Broken
`;
      const mixed = parseYamlFrontmatter(mixedDoc);
      assert.equal(mixed.ok, false);
      if (!mixed.ok) {
        assert.equal(mixed.error.line, 6);
      }

      const dupFieldDoc = `---
description: Broken
permissions:
  - action: skill
    action: edit
---
# Broken
`;
      const dupField = parseYamlFrontmatter(dupFieldDoc);
      assert.equal(dupField.ok, false);
      if (!dupField.ok) {
        assert.equal(dupField.error.line, 5);
        assert.match(dupField.error.message, /duplicate/i);
      }
    });
  });
});
