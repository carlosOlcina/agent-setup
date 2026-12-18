import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import {
  CLIENT_CAPABILITIES_META_KEY,
  PROTOCOL_VERSION_META_KEY,
} from "@modelcontextprotocol/server";
import { formatGuideMarkdown } from "../lib/format-guide.ts";
import { getGuide, guides } from "../lib/catalog.ts";

let server: ChildProcess | undefined;
let origin: string;
let output = "";

async function availablePort(): Promise<number> {
  const listener = createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const address = listener.address();
  assert.ok(address && typeof address === "object");
  await new Promise<void>((resolve, reject) =>
    listener.close((error) => (error ? reject(error) : resolve())),
  );
  return address.port;
}

before(async () => {
  const port = await availablePort();
  origin = `http://127.0.0.1:${port}`;
  server = spawn(
    process.execPath,
    [
      fileURLToPath(
        new URL("../node_modules/next/dist/bin/next", import.meta.url),
      ),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    {
      cwd: fileURLToPath(new URL("../", import.meta.url)),
      env: { ...process.env, DOCS_PUBLIC_ORIGIN: origin },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );
  server.stdout?.on("data", (data) => {
    output += data.toString();
  });
  server.stderr?.on("data", (data) => {
    output += data.toString();
  });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`Next.js exited: ${output}`);
    try {
      const response = await fetch(`${origin}/docs`);
      await response.text();
      if (response.ok) return;
    } catch {
      /* Wait for the process to listen. */
    }
    await delay(100);
  }
  throw new Error(`Next.js did not become ready: ${output}`);
});

after(async () => {
  if (server && server.exitCode === null && server.signalCode === null) {
    const exited = once(server, "exit");
    server.kill();
    await exited;
  }
});

test("R1 R2 R3 R12 R13 R17: built docs landing page displays deployment endpoint, four clients and guide navigation", async () => {
  const response = await fetch(`${origin}/docs`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(html.includes(`${origin}/docs/mcp`));
  for (const text of [
    "codex mcp add olcinaDocs",
    "claude mcp add --transport http olcinaDocs",
    ".cursor/mcp.json",
    "VS Code",
    ".vscode/mcp.json",
    "MCP: Add Server",
    "mcpServers",
  ]) {
    assert.ok(html.includes(text), text);
  }
  for (const guide of guides)
    assert.ok(html.includes(`href="/docs/guides/${guide.id}"`), guide.id);
  assert.ok(!html.includes("/docs/docs/"));
  const config = JSON.parse(
    readFileSync(new URL("../../../vercel.json", import.meta.url), "utf8"),
  );
  assert.equal(config.services.docs.root, "apps/docs");
  assert.equal(
    config.rewrites.find(
      (item: { source: string }) => item.source === "/docs/(.*)",
    ).destination.service,
    "docs",
  );
});

test("R14 R17: known guide matches the catalog and unknown guides return 404", async () => {
  const response = await fetch(`${origin}/docs/guides/platform-codex`);
  assert.equal(response.status, 200);
  const html = await response.text();
  const guide = getGuide("platform-codex");
  assert.ok(guide);
  assert.ok(html.includes(guide.title) && html.includes(guide.summary));
  for (const section of guide.sections) {
    assert.ok(html.includes(section.heading));
    for (const block of section.blocks) {
      if (block.type === "code") assert.ok(html.includes(block.text));
    }
  }
  assert.equal((await fetch(`${origin}/docs/guides/nonexistent`)).status, 404);
});

test("R4 R5 R14 R16 R17: built MCP route supports both protocol eras and shares the guide content", async () => {
  const response = await fetch(`${origin}/docs/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "Mcp-Protocol-Version": "2026-07-28",
      "Mcp-Method": "tools/call",
      "Mcp-Name": "get_doc",
      origin,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "get_doc",
        arguments: { id: "platform-codex" },
        _meta: {
          [PROTOCOL_VERSION_META_KEY]: "2026-07-28",
          [CLIENT_CAPABILITIES_META_KEY]: {},
        },
      },
    }),
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  const guide = getGuide("platform-codex");
  assert.ok(guide);
  assert.ok(result.result.content[0].text.includes(formatGuideMarkdown(guide)));
  const legacy = await fetch(`${origin}/docs/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "Mcp-Protocol-Version": "2025-11-25",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      },
    }),
  });
  assert.equal(legacy.status, 200);
  assert.match(await legacy.text(), /2025-11-25/);
  assert.equal(
    (
      await fetch(`${origin}/docs/mcp`, {
        method: "POST",
        headers: { origin: "https://untrusted.example" },
        body: "bad JSON",
      })
    ).status,
    403,
  );
});
