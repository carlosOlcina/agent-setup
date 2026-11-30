import { normalizeLineEndings } from "./markdown.js";

export interface JsonParseError {
  readonly message: string;
  readonly line: number;
}

export interface JsonParseSuccess {
  readonly ok: true;
  readonly data: Readonly<Record<string, unknown>>;
}

export interface JsonParseFailure {
  readonly ok: false;
  readonly error: JsonParseError;
}

export type JsonParseResult = JsonParseSuccess | JsonParseFailure;

function stripBom(content: string): string {
  return content.startsWith("\uFEFF") ? content.slice(1) : content;
}

function countLineAtOffset(content: string, offset: number): number {
  const clamped = Math.max(0, Math.min(offset, content.length));
  let line = 1;
  for (let index = 0; index < clamped; index += 1) {
    if (content[index] === "\n") {
      line += 1;
    }
  }
  return line;
}

function computeLineFromJsonError(content: string, message: string): number {
  const lineMatch = /\(line\s+(\d+)\s+column\s+\d+\)/i.exec(message);
  if (lineMatch?.[1] !== undefined) {
    const parsedLine = Number(lineMatch[1]);
    if (Number.isInteger(parsedLine) && parsedLine >= 1) {
      return parsedLine;
    }
  }

  const posMatch = /position\s+(\d+)/i.exec(message);
  if (posMatch?.[1] !== undefined) {
    const position = Number(posMatch[1]);
    if (Number.isInteger(position) && position >= 0) {
      return countLineAtOffset(content, position);
    }
  }

  const snippetMatch = /,\s*(?:\.\.\.)?"([\s\S]+)"\s+is not valid JSON/i.exec(
    message,
  );
  if (snippetMatch?.[1] !== undefined) {
    const snippet = snippetMatch[1];
    const foundIndex = content.indexOf(snippet);
    if (foundIndex !== -1) {
      return countLineAtOffset(content, foundIndex + snippet.length - 1);
    }
  }

  return 1;
}

export function parseJsonObject(content: string): JsonParseResult {
  const normalized = normalizeLineEndings(stripBom(content));
  if (normalized.trim().length === 0) {
    return {
      ok: false,
      error: {
        message: "JSON content is empty.",
        line: 1,
      },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(normalized) as unknown;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      error: {
        message,
        line: computeLineFromJsonError(normalized, message),
      },
    };
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      error: {
        message: "JSON root value must be an object.",
        line: 1,
      },
    };
  }

  return {
    ok: true,
    data: parsed as Readonly<Record<string, unknown>>,
  };
}
