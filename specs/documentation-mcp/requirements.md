# Documentation MCP Requirements

- **R1:** The system SHALL serve a public documentation landing page at `/docs`.
- **R2:** The system SHALL display the absolute MCP connection URL for the documentation deployment with the `/docs/mcp` path.
- **R3:** The system SHALL publish remote MCP connection instructions for Codex, Claude Code, Cursor, and VS Code with GitHub Copilot.
- **R4:** The system SHALL expose an unauthenticated Streamable HTTP MCP endpoint at `/docs/mcp` implementing the `2026-07-28` protocol.
- **R5:** WHEN a stateless Streamable HTTP client uses a 2025-era MCP protocol, the system SHALL process its initialization, tool discovery, and tool calls through the same endpoint.
- **R6:** The system SHALL advertise the documentation search, guide retrieval, and platform setup tools with explicit input schemas and read-only annotations.
- **R7:** WHEN a client supplies a valid search query, the system SHALL return matching catalog entries containing stable guide IDs, titles, summaries, and documentation paths.
- **R8:** WHEN a client requests a known guide ID, the system SHALL return the complete public guide in Markdown.
- **R9:** WHEN a client requests a known platform ID, the system SHALL return its SDD harness setup instructions with the installation command and generated project configuration paths.
- **R10:** IF a tool receives invalid input or an unknown guide or platform identifier, THEN the system SHALL return an informative MCP error without an internal stack trace.
- **R11:** IF a valid search query matches no public guide, THEN the system SHALL return an empty result with an explanation.
- **R12:** The system SHALL publish guides covering Node.js prerequisites, CLI `init`, `add`, `validate`, dry runs, flags, merge conflicts, output language, and the SDD workflow.
- **R13:** The system SHALL publish setup guides for the nine platform IDs `agents`, `claude`, `codex`, `gemini`, `opencode`, `dsh`, `junie`, `cursor`, and `github`, covering ten coding-agent tools.
- **R14:** The system SHALL render website and MCP documentation from the same curated public guide catalog.
- **R15:** The system SHALL restrict MCP results to content from the explicitly registered public catalog.
- **R16:** IF an MCP HTTP request contains an untrusted Origin header, THEN the system SHALL reject the request with HTTP 403 before processing the MCP method.
- **R17:** The system SHALL retain the existing Vercel `/docs` routing boundary for the documentation pages and MCP endpoint.
- **R18:** The system SHALL NOT expose arbitrary file access, command execution, user data access, or repository mutation capabilities through MCP.
