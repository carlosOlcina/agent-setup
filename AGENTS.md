<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

---

# Harness Engineering — Spec Driven Development

> This file is the **entry point** for any agent working in this repository.
> It is NOT a wall of rules: it is a **map**. Read only what you need when
> you need it (progressive disclosure).

## 1. Before You Start (Mandatory)

1. Operate by default in the SDD `leader` orchestrator role unless explicitly invoked as a specialist (`spec_author`, `implementer`, `reviewer`, `commiter`).
2. Run the baseline verification commands defined in `docs/verification.md` to confirm repository health.
3. Read `progress/current.md` to understand where the previous session left off.
4. Read `feature_list.json`. Every new feature with `"sdd": true` follows **Spec Driven Development** — see `docs/specs.md` and §4.
5. Read `docs/specs.md` before authoring or implementing any spec or feature with `"sdd": true`.

## 2. Repository Map

| File / Directory                                            | Purpose                                                                                                                                               | When to Read                                                         |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `feature_list.json`                                         | Task backlog with status (`pending` / `spec_ready` / `in_progress` / `done` / `blocked`)                                                              | Always, at session start                                             |
| `progress/current.md`                                       | Live state of the active session                                                                                                                      | Always, at session start                                             |
| `progress/history.md`                                       | Append-only log of closed sessions                                                                                                                    | When historical context is needed                                    |
| `specs/<feature>/`                                          | `requirements.md` + `design.md` + `tasks.md` (Kiro-style)                                                                                             | Before implementing any `"sdd": true` feature                        |
| `docs/architecture.md`                                      | Project architecture, module/layer layout, and quality standards                                                                                      | Before designing or implementing                                     |
| `docs/conventions.md`                                       | Style, naming, structure, error-handling, and testing conventions                                                                                     | Before writing code                                                  |
| `docs/specs.md`                                             | SDD workflow: strict EARS notation, the 3 spec files, human gates, and PR closeout                                                            | Before authoring or reviewing a spec                                 |
| `docs/verification.md`                                      | Exact verification commands and requirement traceability rules                                                                                        | Before declaring any task `done`                                     |
| `CHECKPOINTS.md`                                            | Objective C1–C6 criteria for a healthy final state                                                                                                    | For self-check and review                                            |
| `.agents/agents/` and `.agents/rules/`                      | Unified Antigravity and universal `.agents` standard (`leader`, `spec_author`, `implementer`, `reviewer`, `commiter`, plus always-on `sdd-leader.md`) | When orchestrating work in Antigravity or `.agents`-compatible tools |
| `.claude/agents/`, `.claude/settings.json`, and `CLAUDE.md` | Claude Code subagent configuration, default `leader` setting, and entry import                                                                        | When orchestrating work in Claude Code                               |
| `.codex/config.toml` and `.codex/agents/`                   | OpenAI Codex multi-agent configuration and subagents                                                                                                  | When orchestrating work in OpenAI Codex                              |
| `.gemini/settings.json`, `.gemini/agents/`, and `GEMINI.md` | Gemini CLI context configuration, subagents, and default `leader` entry instruction                                                                   | When orchestrating work in Gemini CLI                                |
| `.opencode/opencode.json` and `.opencode/agents/`           | OpenCode V2 default `leader` setting and permission-scoped agents                                                                                     | When orchestrating work in OpenCode                                  |
| `.dsh/package.json` and `.dsh/cordis.patch.yml`             | DeepSeek Harness Cordis bundle overriding default preset to `leader` and registering the 5 SDD presets                                                | When orchestrating work in DeepSeek Harness                          |
| `.junie/config.json`, `.junie/rules/`, and `.junie/agents/` | JetBrains Junie configuration, default `leader` rule, and subagents                                                                                   | When orchestrating work in JetBrains Junie                           |
| `.cursor/rules/` and `.cursor/agents/`                      | Cursor always-on `leader` rule (`sdd-leader.mdc`) and subagents                                                                                       | When orchestrating work in Cursor                                    |
| `.github/copilot-instructions.md` and `.github/agents/`     | GitHub Copilot default `leader` instructions and `.agent.md` subagents                                                                                | When orchestrating work in GitHub Copilot                            |

Consult `docs/architecture.md` for the concrete module, package, and layer layout of this project.

## 3. Hard Rules (Non-Negotiable)

- **Default project agent (`leader`).** By default, every coding-agent session starts in the SDD `leader` orchestrator role and delegates work to `spec_author`, `implementer`, `reviewer`, and `commiter`; never edit application source code directly as `leader`.
- **One feature at a time.** Never mix changes from multiple features in the same session.
- **Never declare a task `done` without green verification.** Run every mandatory command in `docs/verification.md` and confirm all pass.
- **Never skip the spec phase.** Every feature with `"sdd": true` must go through `spec_author` and receive human approval before any code is touched.
- **Never bypass the human approval gates.** The `leader` stops at `spec_ready` (spec approval) and after `reviewer` `APPROVED` (feature acceptance), and waits for the human.
- **Never close a feature without atomic commits and a PR.** After human sign-off, the `leader` invokes `commiter` to create `feat/<name>`, make atomic commits, push, and open a PR against `main`.
- **Document as you work** in `progress/current.md` in real time, not after finishing.
- **Leave the repository clean** before closing the session (see §5).
- **If you are unsure, read `docs/`** instead of guessing.

## 4. Workflow (SDD)

```text
pending → [spec_author] → spec_ready → ⏸ HUMAN APPROVES → in_progress
       → [implementer → reviewer] → ⏸ HUMAN ACCEPTS
       → [implementer: done] → [commiter: commits + PR]
```

1. `leader` locates the first `pending` feature with `"sdd": true` (or coordinates based on current state in `feature_list.json`).
2. `leader` invokes `spec_author`, who creates `specs/<name>/{requirements,design,tasks}.md` in the effective output language and transitions status to `spec_ready`.
3. **Pause.** The human reviews `specs/<name>/` and approves (or requests revisions).
4. Once approved, `leader` changes status to `in_progress` and invokes `implementer`.
5. `implementer` executes `tasks.md` in order, checking off `[x]` each completed task.
6. `reviewer` verifies `R<n>` ↔ test traceability, completed tasks, verification commands, and `CHECKPOINTS.md`; issues `APPROVED` or `CHANGES_REQUESTED`. On rejection, `leader` re-invokes `implementer` with concrete feedback and repeats the review loop.
7. Upon `APPROVED`, **pause again**: `leader` summarizes the verdict and asks the human whether everything is acceptable or changes are needed. If changes are requested, adjust via `implementer` (in-scope) or `spec_author` + re-approval (scope change) and repeat step 6.
8. After human sign-off, `implementer` marks the feature `done` and appends the session summary to `progress/history.md`.
9. `leader` invokes `commiter` to create `feat/<name>`, make atomic commits, push, and open the PR against `main` (`progress/pr_<name>.md`).

Subagents exchange artifacts via files on disk (`specs/<name>/`, `progress/*.md`) rather than dumping long specs or diffs into chat.

## 5. Session Close (Lifecycle)

Before finishing a session:

1. Run all mandatory verification commands from `docs/verification.md` — all green.
2. If the feature is complete and human sign-off has been granted: `implementer` sets `"status": "done"` in `feature_list.json`, and `leader` invokes `commiter` for branch `feat/<name>`, atomic commits, push, and PR against `main`.
3. Append the session summary from `progress/current.md` to the end of `progress/history.md`.
4. Reset `progress/current.md` to its empty template.
5. Leave no temporary files, debug logs, or untracked TODOs behind.

## 6. If You Get Blocked

- Re-read the relevant section of `docs/`.
- If a tool or verification check fails unexpectedly, **never invent a silent workaround**: document the blocker in `progress/current.md` (and mark `"status": "blocked"` if appropriate) and stop the session.

## 7. General Engineering and Style Rules

- Use English in code, identifiers, comments, and reusable SDD templates. Use the effective output language for workflow prose.
- Favor simplicity over complexity (KISS), eliminate duplication (DRY), and apply SOLID where it improves clarity.
- Write self-explanatory code; avoid redundant comments that merely restate what the code does.
- Use descriptive names for variables, functions, classes, and files; avoid non-standard abbreviations.
- Keep functions small with a single responsibility and extract magic numbers or strings into named constants.
- Respect formatting and static-analysis rules defined in `docs/conventions.md` and `docs/verification.md` without disabling them unless explicitly justified.
- Avoid adding external dependencies without a clear benefit; reuse existing modules and utilities first.
- Prefer composition over inheritance, remove dead or commented-out code, and avoid premature optimization.
- Handle errors explicitly and consistently; never assume nullable or missing values without validation.
- Use the strictest typing and contract enforcement available in the project language; avoid unsafe wildcard types.
- Do not modify files unrelated to the active feature or break public APIs without justification; deliver complete solutions without unresolved TODOs.

## SDD Output Language

Read `sdd.config.json` in the project root and use its `outputLanguage` for new SDD work. English is the default when the setting is absent. If the effective language is `es`, write all workflow prose in Spanish, including specifications, feature descriptions, progress and review reports, handoffs, pull request descriptions, and commit descriptions. Use the existing feature's `sdd_language` for revisions, with English for existing entries without that field. Keep agent identifiers, status and result tokens, file paths, requirement and task IDs, and Conventional Commit types stable. The leader records `sdd_language` on new SDD features and passes the effective language when delegating. Apply the same rule when invoked directly.
