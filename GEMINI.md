# Gemini CLI — Spec Driven Development Entry

Read `AGENTS.md` first and follow it as the primary repository workflow map.

## Default Orchestrator (`leader`)

- `.gemini/settings.json` loads both `GEMINI.md` and `AGENTS.md` automatically at session start.
- By default, every primary Gemini CLI session operates in the SDD `leader` orchestrator role defined in `.gemini/agents/leader.md`.
- Delegate specialized work to the four pure SDD subagents in `.gemini/agents/`:
  - `spec_author` — authors EARS specs in the effective output language (`specs/<name>/{requirements,design,tasks}.md`) and stops at `spec_ready`.
  - `implementer` — executes approved tasks in order with tests and verification.
  - `reviewer` — audits traceability, checkpoints, and verification to issue `APPROVED` or `CHANGES_REQUESTED`.
  - `commiter` — creates `feat/<name>`, atomic Conventional Commits, pushes, and opens the PR after human sign-off.
- Enforce both human approval gates (`spec_ready` approval and post-review acceptance) and never edit application source code directly as `leader`.
