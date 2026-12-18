import type { Guide } from "../interfaces/guide.interface.ts";

export const gettingStarted: Guide = {
  id: "getting-started",
  title: "Getting started",
  summary:
    "Install the SDD harness in a repository with the interactive CLI and verify the result.",
  keywords: [
    "install",
    "initialization",
    "npm",
    "npx",
    "Node.js",
    "prerequisites",
  ],
  sections: [
    {
      heading: "Prerequisites",
      blocks: [
        {
          type: "paragraph",
          text: "Use Node.js 24 or newer. Open a terminal in the repository where you want to configure the coding agents. The published package @carlos-olcina/ia runs directly with npx.",
        },
        {
          type: "code",
          language: "bash",
          text: "node --version\nnpx @carlos-olcina/ia init",
        },
      ],
    },
    {
      heading: "Run the installer",
      blocks: [
        {
          type: "paragraph",
          text: "Select the coding-agent platforms, review the detected stack and verification commands, select English or Spanish for SDD workflow output, and confirm the installation. Existing custom configuration is merged by default; conflicting required values produce an error before files are written.",
        },
        {
          type: "paragraph",
          text: "For unattended setup, choose your platforms explicitly and accept the detected defaults.",
        },
        {
          type: "code",
          language: "bash",
          text: "npx @carlos-olcina/ia init --platforms codex,claude --yes",
        },
      ],
    },
    {
      heading: "Verify and begin",
      blocks: [
        {
          type: "code",
          language: "bash",
          text: "npx @carlos-olcina/ia validate",
        },
        {
          type: "paragraph",
          text: "Review the generated project documentation and verification commands. Open your configured coding agent in the target repository and ask the leader to start or resume an SDD feature.",
        },
        {
          type: "link",
          label: "Understand the SDD workflow",
          href: "/docs/guides/sdd-workflow",
        },
      ],
    },
  ],
};
