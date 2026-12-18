import type { Guide } from "../interfaces/guide.interface.ts";

export const cliReference: Guide = {
  id: "cli-reference",
  title: "CLI reference",
  summary:
    "Commands, flags, dry runs, platform selection and exit codes for the Olcina-IA installer.",
  keywords: [
    "init",
    "add",
    "validate",
    "--dry-run",
    "flags",
    "commands",
    "exit codes",
  ],
  sections: [
    {
      heading: "Commands",
      blocks: [
        {
          type: "code",
          language: "text",
          text: "npx @carlos-olcina/ia [init|add|validate] [target-dir] [options]",
        },
        {
          type: "paragraph",
          text: "init configures the SDD harness, selected platforms and project adapter documentation. add installs additional platform configurations while preserving configured adapter and core files by default. validate checks the harness in read-only project mode.",
        },
        {
          type: "code",
          language: "bash",
          text: "npx @carlos-olcina/ia init --platforms codex --yes\nnpx @carlos-olcina/ia add --platforms cursor --yes\nnpx @carlos-olcina/ia validate",
        },
      ],
    },
    {
      heading: "Options",
      blocks: [
        {
          type: "paragraph",
          text: "--root <dir> sets the target directory (the current working directory by default). --platforms <csv> selects one or more of agents,claude,codex,gemini,opencode,dsh,junie,cursor,github. --yes or -y accepts detected defaults without interaction; add requires explicit platforms in this mode.",
        },
        {
          type: "paragraph",
          text: "--merge enables non-destructive default merging. --overwrite replaces existing files while preserving managed blocks. --skip-existing creates missing files only. These three flags are mutually exclusive.",
        },
        {
          type: "paragraph",
          text: "--dry-run previews file operations without writes. --no-validate skips post-install validation for init and add. --json emits structured JSON. --help or -h shows usage; --version or -v shows the CLI version.",
        },
        {
          type: "code",
          language: "bash",
          text: "npx @carlos-olcina/ia init --platforms codex --yes --dry-run\nnpx @carlos-olcina/ia validate --json",
        },
      ],
    },
    {
      heading: "Exit codes",
      blocks: [
        {
          type: "paragraph",
          text: "0 means success, 1 means validation failure, a configuration conflict or cancellation, and 2 means invalid command-line usage. Read any reported issues, correct the target project configuration, and retry.",
        },
        {
          type: "link",
          label: "Resolve configuration conflicts",
          href: "/docs/guides/configuration",
        },
      ],
    },
  ],
};
