import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import {
  getGuide,
  getPlatformGuide,
  guidePath,
  searchGuides,
} from "./catalog.ts";
import { PLATFORM_IDS } from "./const/platforms.const.ts";
import { formatGuideMarkdown } from "./format-guide.ts";
import { resolvePublicOrigin, validateMcpOrigin } from "./mcp-origin.ts";

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

function textResult(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "search_docs",
      {
        title: "Search documentation",
        description:
          "Search Olcina-IA documentation for CLI usage, SDD workflow, configuration and platform setup. Use returned guide IDs with get_doc.",
        inputSchema: z.object({ query: z.string().trim().min(1).max(256) }),
        annotations,
      },
      async ({ query }) => {
        const matches = searchGuides(query);
        return textResult(
          JSON.stringify({
            matches,
            ...(matches.length === 0
              ? {
                  message:
                    "No public guides match this query. Try a broader keyword.",
                }
              : {}),
          }),
        );
      },
    );
    server.registerTool(
      "get_doc",
      {
        title: "Read a guide",
        description:
          "Retrieve the complete public Markdown guide by its stable documentation ID.",
        inputSchema: z.object({ id: z.string().trim().min(1).max(80) }),
        annotations,
      },
      async ({ id }) => {
        const guide = getGuide(id);
        if (!guide)
          return {
            ...textResult(
              "Unknown guide ID. Use search_docs to find a public guide.",
            ),
            isError: true,
          };
        return textResult(
          `${formatGuideMarkdown(guide)}\n\nDocumentation: ${guidePath(guide.id)}`,
        );
      },
    );
    server.registerTool(
      "get_platform_setup",
      {
        title: "Get platform setup",
        description:
          "Retrieve installation and configuration instructions for a supported coding-agent platform.",
        inputSchema: z.object({ platform: z.enum(PLATFORM_IDS) }),
        annotations,
      },
      async ({ platform }) => {
        const guide = getPlatformGuide(platform);
        return textResult(
          `${formatGuideMarkdown(guide)}\n\nDocumentation: ${guidePath(guide.id)}`,
        );
      },
    );
  },
  {
    serverInfo: { name: "olcina-docs", version: "0.1.0" },
    instructions:
      "Read-only Olcina-IA documentation. Search for public guides or retrieve platform setup instructions.",
    maxSubscriptions: 0,
  },
);

export async function handleMcpRequest(request: Request): Promise<Response> {
  return validateMcpOrigin(request, resolvePublicOrigin()) ?? handler(request);
}
