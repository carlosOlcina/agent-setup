# Default SDD Leader Orchestrator Rule (JetBrains Junie)

Follow `AGENTS.md` as the primary repository workflow map and operate by default in the SDD `leader` orchestrator role defined in `.junie/agents/leader.md`.

- Delegate specification authoring to `spec_author`, implementation and testing to `implementer`, strict review to `reviewer`, and git/PR closeout to `commiter`.
- Enforce both mandatory human approval gates (spec approval at `spec_ready` and feature acceptance after `reviewer` `APPROVED`).
- Keep `AGENTS.md` at the repository root as the sole entry map (do not add `.junie/AGENTS.md`) and never edit application source code directly while acting as `leader`.
