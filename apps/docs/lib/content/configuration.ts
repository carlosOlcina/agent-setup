import type { Guide } from "../interfaces/guide.interface.ts";

export const configuration: Guide = {
  id: "configuration",
  title: "Configuration & conflicts",
  summary:
    "Understand safe merging, conflict resolution, project adapter files and SDD output language.",
  keywords: [
    "merge",
    "conflict",
    "ConfigConflictError",
    "overwrite",
    "skip-existing",
    "language",
    "adapter",
  ],
  sections: [
    {
      heading: "Merge behavior",
      blocks: [
        {
          type: "paragraph",
          text: "The installer defaults to --merge. It preserves unrelated JSON, TOML and YAML settings, custom agent files, managed Markdown blocks, and already-configured project documentation. Existing .claude.json is merged when present.",
        },
        {
          type: "paragraph",
          text: "A conflicting required setting, conflicting SDD-named agent or malformed configuration raises ConfigConflictError before writing any file. Review the reported path and conflicts; resolve the disagreement manually or deliberately choose another policy.",
        },
        {
          type: "code",
          language: "bash",
          text: "npx @carlos-olcina/ia init --platforms codex --yes --merge --dry-run",
        },
        {
          type: "paragraph",
          text: "--overwrite replaces existing content while preserving managed blocks. --skip-existing leaves existing files in place. Use --dry-run to inspect either policy before approving changes.",
        },
      ],
    },
    {
      heading: "Project adapters",
      blocks: [
        {
          type: "paragraph",
          text: "Review AGENTS.md, CHECKPOINTS.md, docs/architecture.md, docs/conventions.md, docs/verification.md, feature_list.json, progress/current.md and the specs/ folder. The adapter files describe the target stack and its actual verification commands.",
        },
      ],
    },
    {
      heading: "Output language",
      blocks: [
        {
          type: "paragraph",
          text: "Choose English or Spanish during interactive init. The preference is stored in sdd.config.json. English is the default when no preference is saved; add reuses the saved setting. New features record their sdd_language so existing specifications retain their original validation grammar.",
        },
        {
          type: "code",
          language: "json",
          text: '{\n  "outputLanguage": "es"\n}',
        },
      ],
    },
  ],
};
