# Olcina-IA documentation

The Next.js documentation service runs under the existing /docs base path.
It publishes the same curated guide catalog on the website and through the
read-only Model Context Protocol server.

## Local development

From the repository root, with Node.js >= 24 and pnpm installed:

```bash
pnpm --filter docs dev
```

Open http://localhost:3001/docs for the documentation and connect native
Streamable HTTP MCP clients to http://localhost:3001/docs/mcp.

```bash
codex mcp add olcinaDocs --url http://localhost:3001/docs/mcp
codex mcp list
```

The landing page includes connection instructions for Codex, Claude Code,
Cursor, and VS Code with GitHub Copilot.

## Deployment

The existing Vercel docs service serves /docs and /docs/(.*), including
/docs/mcp. For a custom domain, set DOCS_PUBLIC_ORIGIN to its absolute
HTTPS origin, for example https://example.com, without a path. Vercel's
deployment URL is used when the setting is absent, and the local origin
is used in local development. The public endpoint is always that origin
plus /docs/mcp.

The endpoint is unauthenticated, stateless, and read-only. It implements
Streamable HTTP for the 2026-07-28 protocol and stateless 2025-era clients.
Requests carrying an Origin header must match the configured public origin.

## Catalog

Public content is explicitly registered in lib/content and lib/catalog.ts.
The website and MCP Markdown formatter read the same structured guides.
The three tools are search_docs, get_doc and get_platform_setup.

To verify changes from the workspace root:

```bash
pnpm lint
pnpm check-types
pnpm test
pnpm build
```

The docs tests include catalog coverage, real JSON-RPC exchanges and requests
against a built Next.js server.
