@AGENTS.md

## Claude Code

- `.claude/settings.json` configures `"agent": "leader"` as the default project agent so every Claude Code session starts in the SDD `leader` orchestrator role.
- Project subagents live in `.claude/agents/` (`leader`, `spec_author`, `implementer`, `reviewer`, `commiter`).
- To target a specific specialist explicitly, run `claude --agent <name>` or let `leader` delegate through the `Agent` tool.
