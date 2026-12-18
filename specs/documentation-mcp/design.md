# Documentation MCP Design

## Architecture

The existing private Next.js application in `apps/docs` already has the `/docs` base path, port 3001 for local development, and its own Vercel service. Replace the starter landing page with a documentation site and add `app/mcp/route.ts` to the same application. Next.js applies the base path to both surfaces; the MCP URL is consequently `/docs/mcp`. Keep `next.config.js` and `vercel.json` routing intact.

The transport and documentation catalog are application-local. `apps/web` has no dependency on `apps/docs`. `packages/agent-conf` remains private, read-only, stack-agnostic, and free of runtime dependencies. The CLI and published package contract are unchanged. Author the public guides against `packages/cli/README.md`, the CLI help and platform strategies, the canonical SDD templates, and `docs/specs.md`. The catalog is curated source content, not a runtime index of repository files.

```text
Coding agent (remote MCP client) ── HTTP /docs/mcp ── MCP adapter
                                                        │
Browser ── HTTP /docs ── Next.js guide page ───────────────┤
                                                        ▼
                                                Public guide catalog
```

The Next.js MCP route uses `mcp-handler` v2 with the official `@modelcontextprotocol/server` v2 SDK and Zod v4 for schema validation. Resolve and lock compatible stable versions in `apps/docs/package.json` and `pnpm-lock.yaml`. The adapter serves the `2026-07-28` protocol and the stateless backward-compatible `2025-03-26`, `2025-06-18`, and `2025-11-25` Streamable HTTP protocol versions advertised by the selected SDK. Use the adapter's documented stateless configuration and delegate protocol framing, discovery, legacy initialization, method dispatch, validation, and response formatting to it. Each request is independent, requiring no session store or Redis. Never implement JSON-RPC parsing or session management by hand.

## Public catalog and documentation pages

Use a typed, immutable catalog of explicitly registered guide entries with stable IDs. Each guide contains a title, search summary, search keywords, and structured sections with headings, paragraphs, code blocks, and links. Keep guide bodies in focused content modules. The web renderer and the MCP Markdown formatter convert the same sections into their respective outputs, so edits affect both surfaces together. The catalog is public content only; it has no dependency on filesystem lookup, environment values containing secrets, or the CLI installation engine.

| Guide ID | Contents |
| --- | --- |
| `getting-started` | Node.js >= 24 and `npx @carlos-olcina/ia init`, interactive setup, non-interactive example, validation |
| `cli-reference` | `init`, `add`, `validate`, target directory, documented flags, dry run and exit codes |
| `configuration` | Merge defaults, conflicting configuration errors, overwrite/skip flags, adapter files and output language (`sdd.config.json`) |
| `sdd-workflow` | Five roles, feature statuses, specifications, approval gates, verification and PR closeout |
| `platform-<id>` | Individual setup guide for each platform ID, tool names, example CLI installation/add commands, generated configuration paths, and its default leader mechanism |

The landing page lists the guides with readable titles and links to `/docs/guides/<id>`. A guide page returns 404 for an unknown ID. Use Next.js `Link` with internal route paths relative to its base path, so rendered URLs include `/docs` exactly once. Replace the starter branding, style the documentation responsively, and set page metadata for Olcina-IA. The landing page includes the actual endpoint URL and connection examples constructed from that same URL.

Resolve the public origin from a validated optional `DOCS_PUBLIC_ORIGIN` (for a customary production domain) or Vercel's deployment URL, falling back to `http://localhost:3001` for the local application. Validate it as an absolute HTTP(S) origin with no credentials, path, query, or fragment. Production URLs use HTTPS, while local development accepts HTTP on loopback. Keep origin resolution in a server-side module and avoid exposing any unrelated environment variables. A deployment on a custom domain sets the optional origin explicitly. All snippets use the same `${origin}/docs/mcp` endpoint; the local README includes the port and production configuration.

Connection examples (where `<MCP_URL>` is substituted with the resolved deployment endpoint):

- Codex: `codex mcp add olcinaDocs --url <MCP_URL>` and then `codex mcp list`.
- Claude Code: `claude mcp add --transport http olcinaDocs <MCP_URL>` and then `claude mcp list`.
- Cursor: add `{"mcpServers":{"olcinaDocs":{"url":"<MCP_URL>"}}}` to `.cursor/mcp.json` and enable the server in Cursor settings.
- VS Code with Copilot: add an HTTP server at `<MCP_URL>` through `MCP: Add Server` and select the intended configuration scope. For portable Copilot workspace configuration, use `.mcp.json` with `{"mcpServers":{"olcinaDocs":{"type":"http","url":"<MCP_URL>","tools":["*"]}}}`. The editor-managed `.vscode/mcp.json` alternative uses `{"servers":{"olcinaDocs":{"type":"http","url":"<MCP_URL>"}}}`.

Explain that adding the documentation MCP gives the agent access to documentation. To install or configure the SDD harness, the user or agent subsequently runs the documented CLI in the target repository. Include a verification prompt such as asking the agent how to install the Codex harness using the Olcina-IA documentation tools.

## Contracts

The shared interfaces live under `apps/docs/lib/interfaces/`. The public logic exposes these conceptual TypeScript contracts, with readonly fields and arrays where applicable:

- `Guide`: `id: string`, `title: string`, `summary: string`, `keywords: readonly string[]`, `sections: readonly GuideSection[]`.
- `GuideSection`: `heading: string`, `blocks: readonly GuideBlock[]`, where `GuideBlock` is a discriminated union for paragraphs, code, and links.
- `GuideMatch`: `id: string`, `title: string`, `summary: string`, `path: string`.
- `PlatformId`: closed union of the nine existing CLI platform identifiers.
- `getGuide(id: string): Guide | undefined` performs an exact catalog lookup.
- `searchGuides(query: string): readonly GuideMatch[]` normalizes whitespace and case and searches titles, summaries, keywords, and guide text; deterministic catalog order, deduplicated IDs, bounded by the catalog size.
- `getPlatformGuide(platform: PlatformId): Guide` resolves the platform's explicit catalog entry.
- `formatGuideMarkdown(guide: Guide): string` preserves headings, body text, code blocks, and links.
- `getMcpUrl(origin: string): string` yields the endpoint under the existing base path.

Register the following tools with explicit input schemas and concise descriptions that encourage agents to choose them for current configuration guidance. Mark all tools `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, and `openWorldHint: false`.

| Tool | Input schema | Result |
| --- | --- | --- |
| `search_docs` | `{ query: string }`, trimmed nonempty query up to 256 characters | JSON text with `{ matches: GuideMatch[] }`; empty matches with a short explanation when there is no hit |
| `get_doc` | `{ id: string }`, nonempty ID up to 80 characters | Text containing guide title, complete Markdown, and its canonical documentation path |
| `get_platform_setup` | `{ platform: PlatformId }` enum | Text containing setup guide Markdown including the appropriate `npx @carlos-olcina/ia init --platforms <id>` and `add --platforms <id>` examples and project paths |

No additional tool accepts a file path, shell command, URL to fetch, repository identifier, credential, or mutation request. The server advertises only the documentation capabilities.

## Error and exception handling

The HTTP route wraps the SDK handler with its documented Origin validation helper. Requests with no Origin header are permitted for CLI and native MCP clients. When present, Origin must exactly match a trusted deployment or local origin derived from trusted configuration. Reject malformed, opaque, or unrelated origins with HTTP 403 before invoking the transport. Deployment-provided public origins are trusted configuration; arbitrary client-supplied forwarding headers do not expand the allowlist. Do not configure permissive CORS. Delegate unsupported methods, malformed JSON-RPC, unsupported protocol versions, and schema errors to the SDK; error responses must not reveal internal stacks. An unknown catalog ID produces an MCP tool error (`isError: true`) with a short message directing the client to `search_docs`. The platform enum rejects unknown identifiers with the SDK's validation error. Valid searches with no matches return a successful empty result. Direct requests for IDs resembling paths (including traversal) behave like unknown catalog IDs.

## Files and test plan

| File or directory | Purpose |
| --- | --- |
| `apps/docs/app/page.tsx`, `page.module.css`, `layout.tsx`, `globals.css` | Public landing page, connection instructions, and documentation styling/metadata |
| `apps/docs/app/guides/[id]/page.tsx` | Catalog-driven guide pages with missing-ID handling |
| `apps/docs/app/mcp/route.ts` | MCP route integration and HTTP method exports following the installed adapter API |
| `apps/docs/lib/content/` | Curated guide modules and explicit registration of platform guides |
| `apps/docs/lib/interfaces/`, `lib/const/` | Shared types, platform IDs, and route constants |
| `apps/docs/lib/catalog.ts`, `lib/format-guide.ts` | Catalog lookup, deterministic search, Markdown conversion |
| `apps/docs/lib/mcp-server.ts`, `lib/mcp-origin.ts` | Tool registrations, trusted origin configuration, transport wrapper |
| `apps/docs/components/guide-article.tsx`, `components/mcp-connection.tsx` | Reused documentation presentation and client examples |
| `apps/docs/tests/catalog.test.ts`, `tests/mcp.test.ts`, `tests/docs-http.test.ts` | Node test runner tests covering content, MCP wire exchanges, and Next.js HTTP routing |
| `apps/docs/package.json`, `apps/docs/tsconfig.json`, `pnpm-lock.yaml` | Application-only dependencies, native test script, and TypeScript configuration required for test execution if needed |
| `apps/docs/README.md`, `docs/architecture.md`, `docs/verification.md` | Local development, endpoint configuration, architectural boundaries, and workspace test documentation |

R1–R3 and R17: start the built docs application on an available loopback port using the existing Next start script or binary, check HTTP `/docs`, the displayed endpoint and all client examples, a known guide page and an unknown guide 404, and check the existing Vercel routing config resolves `/docs/mcp` to the docs service. Tear down the server in all test outcomes.

R4–R11, R15–R16, R18: exercise the actual HTTP Route Handler via real JSON-RPC requests or official MCP SDK client, including current discovery and both listing and invoking tools, plus legacy initialization, listing, and invocation exchanges. Decode the actual response content type and body. Assert metadata, annotations, schemas, successful results, invalid input, traversal attempts, absence of mutation tools, and trusted/absent/untrusted Origin behavior, including the 403. Verify that only the three catalog tools are advertised or callable. The built-app integration also exercises `/docs/mcp`, establishing that Next routes the handler correctly.

R12–R14: catalog tests cover all public guide topics, all nine platform IDs with the correct paths and ten tools, unique IDs, matching and no-match queries, and agreement between rendered guide text and MCP content. Validate known CLI flags and commands against the existing CLI source/help and package metadata where practical. The tests use the native Node test runner and their names or explicit comments map each case to requirement IDs. Existing Turbo `test` depends on `build`; add the app's `test` script so tests run through `pnpm test`. Use a native Node-compatible TypeScript import arrangement; preserve strict typechecking. Final verification runs `pnpm lint`, `pnpm check-types`, `pnpm test`, and `pnpm build`.

## Alternatives considered

- A separate application or a standalone stdio server would require another deployment or local process and duplicate configuration. The existing docs service already provides a public HTTP boundary and deploys independently of the web app. Locating the MCP endpoint inside it keeps documentation and server behavior in a single release.
- Serving arbitrary repository Markdown via an MCP file reader would expose paths and potentially internal content. An explicit catalog ensures predictable public scope and shares documentation with the website.
- A custom JSON-RPC transport would take on protocol negotiation, message validation, and compatibility maintenance. The official SDK and Next.js adapter supply both protocol generations and stateless handling.

## References

- [Vercel MCP adapter v2 release and Next.js integration](https://vercel.com/changelog/latest-mcp-spec-now-supported-in-mcp-handler)
- [Vercel Next.js MCP reference application](https://github.com/vercel-labs/mcp-for-next.js)
- [MCP 2026-07-28 specification release](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [Official TypeScript SDK web-standard transport and Origin validation](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/web-standard.md)
- [OpenAI documentation MCP connection examples for Codex, Cursor, and VS Code](https://developers.openai.com/learn/docs-mcp)
- [Claude Code remote MCP setup](https://code.claude.com/docs/en/mcp)
- [VS Code MCP configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)
