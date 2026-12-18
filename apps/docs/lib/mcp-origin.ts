import { originValidationResponse } from "@modelcontextprotocol/server";
import { LOCAL_DOCS_ORIGIN, MCP_PATH } from "./const/index.ts";

export function resolvePublicOrigin(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const configured =
    env.DOCS_PUBLIC_ORIGIN ??
    (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : LOCAL_DOCS_ORIGIN);
  if (!/^https?:\/\/[^/?#]+\/?$/i.test(configured)) {
    throw new Error("DOCS_PUBLIC_ORIGIN must be an absolute HTTP(S) origin");
  }
  const url = new URL(configured);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "DOCS_PUBLIC_ORIGIN must be an HTTP(S) origin; HTTP is limited to loopback",
    );
  }
  return url.origin;
}

export function getMcpUrl(origin: string): string {
  return `${origin}${MCP_PATH}`;
}

export function validateMcpOrigin(
  request: Request,
  trustedOrigin: string,
): Response | undefined {
  const origin = request.headers.get("origin");
  if (origin === null) return undefined;
  const rejected = originValidationResponse(request, [
    new URL(trustedOrigin).hostname,
  ]);
  return (
    rejected ??
    (origin !== trustedOrigin
      ? new Response("Forbidden origin", { status: 403 })
      : undefined)
  );
}
