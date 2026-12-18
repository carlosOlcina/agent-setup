import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CLIENT_CAPABILITIES_META_KEY,
  PROTOCOL_VERSION_META_KEY,
} from "@modelcontextprotocol/server";
import { z } from "zod";
import { POST } from "../app/mcp/route.ts";
import { getGuide } from "../lib/catalog.ts";
import { formatGuideMarkdown } from "../lib/format-guide.ts";
import { resolvePublicOrigin, getMcpUrl } from "../lib/mcp-origin.ts";

const rpcSchema = z.object({
  result: z.record(z.string(), z.unknown()).optional(),
  error: z.object({ code: z.number(), message: z.string() }).optional(),
});
const textContent = z.object({
  content: z.array(z.object({ type: z.literal("text"), text: z.string() })),
  isError: z.boolean().optional(),
});

async function rpc(
  method: string,
  params: Record<string, unknown> = {},
  version = "2026-07-28",
  origin?: string,
) {
  const headers = new Headers({
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "Mcp-Protocol-Version": version,
  });
  if (origin !== undefined) headers.set("origin", origin);
  if (version === "2026-07-28") {
    headers.set("Mcp-Method", method);
    if (typeof params.name === "string") headers.set("Mcp-Name", params.name);
    params = {
      ...params,
      _meta: {
        [PROTOCOL_VERSION_META_KEY]: version,
        [CLIENT_CAPABILITIES_META_KEY]: {},
      },
    };
  }
  const response = await POST(
    new Request("http://localhost:3001/docs/mcp", {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
  const body = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  const json = contentType.includes("text/event-stream")
    ? body
        .split(/\r?\n/)
        .find((line) => line.startsWith("data: "))
        ?.slice(6)
    : body;
  assert.ok(json, body);
  return { status: response.status, ...rpcSchema.parse(JSON.parse(json)) };
}

test("R4 R6 R18: current discovery and list expose exactly three read-only documented tools", async () => {
  const discovery = await rpc("server/discover");
  assert.equal(discovery.status, 200);
  assert.deepEqual(discovery.result?.supportedVersions, ["2026-07-28"]);
  const listed = await rpc("tools/list");
  const tools = z
    .array(
      z.object({
        name: z.string(),
        inputSchema: z.object({
          properties: z.record(z.string(), z.unknown()),
          required: z.array(z.string()),
        }),
        annotations: z.object({
          readOnlyHint: z.literal(true),
          destructiveHint: z.literal(false),
          idempotentHint: z.literal(true),
          openWorldHint: z.literal(false),
        }),
      }),
    )
    .parse(listed.result?.tools);
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    "get_doc",
    "get_platform_setup",
    "search_docs",
  ]);
  assert.deepEqual(
    tools.find((tool) => tool.name === "get_doc")?.inputSchema.required,
    ["id"],
  );
  assert.deepEqual(
    tools.find((tool) => tool.name === "search_docs")?.inputSchema.required,
    ["query"],
  );
  assert.deepEqual(
    tools.find((tool) => tool.name === "get_platform_setup")?.inputSchema
      .required,
    ["platform"],
  );
});

test("R5: legacy versions initialize, discover tools and call them statelessly", async () => {
  for (const version of ["2025-03-26", "2025-06-18", "2025-11-25"]) {
    const initialized = await rpc(
      "initialize",
      {
        protocolVersion: version,
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      },
      version,
    );
    assert.equal(initialized.status, 200);
    assert.equal(initialized.result?.protocolVersion, version);
    const listed = await rpc("tools/list", {}, version);
    assert.equal(listed.status, 200);
    assert.equal(listed.error, undefined);
    const tools = z
      .array(z.object({ name: z.string() }))
      .parse(listed.result?.tools);
    assert.deepEqual(tools.map((tool) => tool.name).sort(), [
      "get_doc",
      "get_platform_setup",
      "search_docs",
    ]);
    const result = await rpc(
      "tools/call",
      { name: "get_doc", arguments: { id: "getting-started" } },
      version,
    );
    assert.match(
      textContent.parse(result.result).content[0]?.text ?? "",
      /Getting started/,
    );
  }
});

test("R7 R8 R9 R11 R14: tool calls search, return canonical Markdown, and retrieve platform paths", async () => {
  const search = await rpc("tools/call", {
    name: "search_docs",
    arguments: { query: "dry run" },
  });
  assert.match(
    textContent.parse(search.result).content[0]?.text ?? "",
    /cli-reference/,
  );
  const missing = await rpc("tools/call", {
    name: "search_docs",
    arguments: { query: "zqxw-undocumented" },
  });
  const result = JSON.parse(
    textContent.parse(missing.result).content[0]?.text ?? "",
  );
  assert.deepEqual(result.matches, []);
  assert.match(result.message, /No public guides/);
  const known = getGuide("getting-started");
  assert.ok(known);
  const doc = await rpc("tools/call", {
    name: "get_doc",
    arguments: { id: known.id },
  });
  assert.equal(
    textContent.parse(doc.result).content[0]?.text,
    `${formatGuideMarkdown(known)}\n\nDocumentation: /docs/guides/getting-started`,
  );
  const platform = await rpc("tools/call", {
    name: "get_platform_setup",
    arguments: { platform: "codex" },
  });
  assert.match(
    textContent.parse(platform.result).content[0]?.text ?? "",
    /npx @carlos-olcina\/ia init --platforms codex/,
  );
  assert.match(
    textContent.parse(platform.result).content[0]?.text ?? "",
    /\.codex\/config.toml/,
  );
});

test("R10 R15 R18: invalid input, traversal and unknown tools fail without stack disclosure", async () => {
  for (const [name, args] of [
    ["get_doc", { id: "../../AGENTS.md" }],
    ["get_doc", { id: "missing" }],
    ["search_docs", { query: "   " }],
    ["get_platform_setup", { platform: "unknown" }],
    ["execute_command", { command: "pwd" }],
  ] as const) {
    const reply = await rpc("tools/call", { name, arguments: args });
    const parsed = textContent.safeParse(reply.result);
    assert.ok(
      reply.error?.message ||
        (parsed.success && parsed.data.isError && parsed.data.content[0]?.text),
    );
    assert.doesNotMatch(JSON.stringify(reply), /(?:\n|\\n)\s*at /);
  }
});

test("R16: untrusted origin fails before MCP; absent and matching origins pass", async () => {
  for (const origin of [
    "https://evil.example",
    "null",
    "http://localhost:9000",
  ]) {
    const response = await POST(
      new Request("http://localhost:3001/docs/mcp", {
        method: "POST",
        headers: { origin },
        body: "not JSON",
      }),
    );
    assert.equal(response.status, 403);
  }
  assert.equal((await rpc("server/discover")).status, 200);
  assert.equal(
    (await rpc("server/discover", {}, "2026-07-28", resolvePublicOrigin()))
      .status,
    200,
  );
});

test("R2 R16: endpoint configuration accepts an origin and rejects unsafe URL components", () => {
  assert.equal(
    getMcpUrl(resolvePublicOrigin({})),
    "http://localhost:3001/docs/mcp",
  );
  assert.equal(
    getMcpUrl(resolvePublicOrigin({ VERCEL_URL: "docs.example.com" })),
    "https://docs.example.com/docs/mcp",
  );
  assert.equal(
    getMcpUrl(
      resolvePublicOrigin({
        DOCS_PUBLIC_ORIGIN: "https://olcina.example",
        VERCEL_URL: "preview.example",
      }),
    ),
    "https://olcina.example/docs/mcp",
  );
  for (const invalid of [
    "http://example.com",
    "https://user:pass@docs.example",
    "https://docs.example/docs",
    "https://docs.example/?x=1",
    "https://docs.example/#hash",
    "not a URL",
  ]) {
    assert.throws(() => resolvePublicOrigin({ DOCS_PUBLIC_ORIGIN: invalid }));
  }
});
