import { PLATFORM_IDS, type PlatformId } from "../const/platforms.const.ts";
import type { Guide } from "../interfaces/guide.interface.ts";

const platforms: Record<
  PlatformId,
  { title: string; files: string; leader: string }
> = {
  agents: {
    title: "Antigravity & universal .agents standard",
    files: "AGENTS.md\n.agents/rules/sdd-leader.md\n.agents/agents/*.md",
    leader:
      "The always-on sdd-leader rule and AGENTS.md select the leader workflow.",
  },
  claude: {
    title: "Claude Code",
    files: "CLAUDE.md\n.claude/settings.json\n.claude/agents/*.md",
    leader: "The native agent setting in .claude/settings.json selects leader.",
  },
  codex: {
    title: "OpenAI Codex",
    files: "AGENTS.md\n.codex/config.toml\n.codex/agents/*.toml",
    leader:
      "AGENTS.md establishes the leader workflow and .codex/config.toml enables multi-agent operation.",
  },
  gemini: {
    title: "Gemini CLI",
    files: "GEMINI.md\nAGENTS.md\n.gemini/settings.json\n.gemini/agents/*.md",
    leader:
      "The project context file configuration and GEMINI.md establish the leader workflow.",
  },
  opencode: {
    title: "OpenCode V2",
    files: ".opencode/opencode.json\n.opencode/agents/*.md",
    leader: "The native default_agent setting selects leader.",
  },
  dsh: {
    title: "DeepSeek Harness (Cordis)",
    files: ".dsh/package.json\n.dsh/cordis.patch.yml",
    leader:
      "The agent-preset-registry override selects leader as the default preset and registers five SDD presets.",
  },
  junie: {
    title: "JetBrains Junie",
    files:
      "AGENTS.md\n.junie/config.json\n.junie/rules/sdd-leader.md\n.junie/agents/*.md",
    leader:
      "The Junie config and always-on rule establish leader as the project agent.",
  },
  cursor: {
    title: "Cursor",
    files: ".cursor/rules/sdd-leader.mdc\n.cursor/agents/*.md",
    leader:
      "The alwaysApply sdd-leader.mdc rule establishes leader as the default.",
  },
  github: {
    title: "GitHub Copilot",
    files: ".github/copilot-instructions.md\n.github/agents/*.agent.md",
    leader:
      "The repository-wide copilot-instructions.md directs the leader workflow.",
  },
};

function platformGuide(id: PlatformId): Guide {
  const { title, files, leader } = platforms[id];
  return {
    id: `platform-${id}`,
    title,
    summary: `Install and configure the Olcina-IA SDD harness for ${title}.`,
    keywords: [id, title, "platform", "setup", "configuration"],
    sections: [
      {
        heading: "Install the harness",
        blocks: [
          {
            type: "paragraph",
            text: `In the target repository, with Node.js 24 or newer, run the installer using platform ID ${id}. If the project already uses Olcina-IA, use add to install this platform.`,
          },
          {
            type: "code",
            language: "bash",
            text: `npx @carlos-olcina/ia init --platforms ${id}\nnpx @carlos-olcina/ia add --platforms ${id}\nnpx @carlos-olcina/ia validate`,
          },
        ],
      },
      {
        heading: "Generated project configuration",
        blocks: [
          { type: "code", language: "text", text: files },
          { type: "paragraph", text: leader },
        ],
      },
      {
        heading: "Start the workflow",
        blocks: [
          {
            type: "paragraph",
            text: "Open the configured coding agent in the target project, review the generated files, and ask the leader to start or resume a single SDD feature.",
          },
          {
            type: "link",
            label: "SDD workflow",
            href: "/docs/guides/sdd-workflow",
          },
        ],
      },
    ],
  };
}

export const platformGuides: readonly Guide[] = PLATFORM_IDS.map(platformGuide);
