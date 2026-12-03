import {
  parseJsonObject as upstreamParseJsonObject,
  parseToml as upstreamParseToml,
  parseYaml as upstreamParseYaml,
  parseYamlFrontmatter as upstreamParseYamlFrontmatter,
} from "@repo/agent-conf";
import type { StructuredParseResult } from "../interfaces/index.js";

export function parseJsonDocument(
  content: string,
): StructuredParseResult<Record<string, unknown>> {
  const result = upstreamParseJsonObject(content);
  if (!result.ok) {
    return {
      ok: false,
      error: {
        message: result.error.message,
        line: result.error.line,
      },
    };
  }
  return {
    ok: true,
    data: { ...result.data },
  };
}

export function parseTomlDocument(
  content: string,
): StructuredParseResult<Record<string, unknown>> {
  const result = upstreamParseToml(content);
  if (!result.ok) {
    return {
      ok: false,
      error: {
        message: result.error.message,
        line: result.error.line,
      },
    };
  }
  return {
    ok: true,
    data: { ...result.data },
  };
}

export function parseYamlDocument(
  content: string,
): StructuredParseResult<unknown> {
  const result = upstreamParseYaml(content);
  if (!result.ok) {
    return {
      ok: false,
      error: {
        message: result.error.message,
        line: result.error.line,
      },
    };
  }
  return {
    ok: true,
    data: result.data,
  };
}

export function parseFrontmatterDocument(
  content: string,
): StructuredParseResult<{
  readonly data: Record<string, unknown>;
  readonly body: string;
}> {
  const result = upstreamParseYamlFrontmatter(content);
  if (!result.ok) {
    return {
      ok: false,
      error: {
        message: result.error.message,
        line: result.error.line,
      },
    };
  }
  return {
    ok: true,
    data: {
      data: { ...result.data },
      body: result.body,
    },
  };
}
