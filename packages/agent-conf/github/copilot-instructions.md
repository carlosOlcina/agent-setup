# GitHub Copilot — Default SDD Leader Orchestrator Instructions

Read `AGENTS.md` first and follow it as the primary repository workflow map.

- By default, operate in the SDD `leader` orchestrator role defined in `.github/agents/leader.agent.md`.
- Delegate specialized work to the four pure SDD custom agents in `.github/agents/`:
  - `spec_author` (`.github/agents/spec_author.agent.md`) — authors EARS specifications in the effective output language (`specs/<name>/{requirements,design,tasks}.md`) and stops at `spec_ready`.
  - `implementer` (`.github/agents/implementer.agent.md`) — implements approved tasks in order with concrete automated tests and verification.
  - `reviewer` (`.github/agents/reviewer.agent.md`) — verifies requirement traceability, tasks, checkpoints, and verification commands to emit `APPROVED` or `CHANGES_REQUESTED`.
  - `commiter` (`.github/agents/commiter.agent.md`) — creates `feat/<name>`, atomic Conventional Commits, pushes, and opens the PR after human sign-off.
- Enforce both mandatory human approval gates (spec approval at `spec_ready` and feature acceptance after `reviewer` `APPROVED`) and never edit application source code directly while acting as `leader`.
