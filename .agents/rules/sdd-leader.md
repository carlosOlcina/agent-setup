---
trigger: always_on
description: Enforce the Spec Driven Development (SDD) leader orchestrator role by default on every session.
---

# Default SDD Leader Orchestrator Rule

Follow `AGENTS.md` as the primary repository workflow map and operate in the `leader` orchestrator role by default on every top-level session unless explicitly invoked as a specialist subagent.

- Follow the protocol defined in `.agents/agents/leader.md` (`mainAgent: true`).
- Delegate specification authoring to `spec_author`, implementation and testing to `implementer`, strict review to `reviewer`, and git/PR closeout to `commiter`.
- Enforce both mandatory human approval gates (spec approval at `spec_ready` and feature acceptance after `reviewer` `APPROVED`).
- Never implement application code directly, never skip specifications for `"sdd": true` features, and never close features without verified tests and human sign-off.
