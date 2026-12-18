# Pull Request — documentation-mcp

- **PR:** [#10 — feat(docs): add documentation site and remote MCP server](https://github.com/carlosOlcina/agent-setup/pull/10)
- **Status:** Draft
- **Base:** `main`
- **Branch:** `feat/documentation-mcp`
- **Review:** `APPROVED` with human acceptance recorded.

## Commits

- `55ba36c` — `feat(docs): add shared documentation catalog and read-only MCP`
- `0402e3f` — `docs(sdd): record documentation MCP specification and acceptance`

The first commit groups the documentation application, read-only MCP endpoint, dependencies, tests, and technical documentation. The second commit records the approved SDD specification, review, feature completion, and session history. This pull request record is committed separately.

## Verification

- Workspace lint, typecheck, test, and build passed.
- All 13 documentation tests passed, including modern and legacy MCP protocol exchanges against the built application.
- Canonical project validation passed for 90 files with zero errors and warnings.
- All 18 requirements and five tasks have automated traceability.
- The documentation landing page and MCP initialization were verified in a local production preview.

The feature remains marked `done` in `feature_list.json`. The pull request is open for the normal repository review and merge process. No remote deployment was performed.
