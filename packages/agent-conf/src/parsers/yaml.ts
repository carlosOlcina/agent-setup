import { normalizeLineEndings } from "./markdown.js";

export type YamlScalar = string | number | boolean | null;
export type YamlValue = YamlScalar | readonly YamlValue[] | YamlObject;

export interface YamlObject {
  readonly [key: string]: YamlValue;
}

export interface YamlParseError {
  readonly message: string;
  readonly line: number;
}

export interface YamlParseSuccess {
  readonly ok: true;
  readonly data: YamlValue;
}

export interface YamlParseFailure {
  readonly ok: false;
  readonly error: YamlParseError;
}

export type YamlParseResult = YamlParseSuccess | YamlParseFailure;

interface ParserCursor {
  readonly lines: readonly string[];
  index: number;
}

interface SplitKeyValueResult {
  readonly ok: true;
  readonly key: string;
  readonly rawValue: string;
}

function stripBom(content: string): string {
  return content.startsWith("\uFEFF") ? content.slice(1) : content;
}

function countLeadingSpaces(line: string): number {
  let count = 0;
  while (count < line.length && line[count] === " ") {
    count += 1;
  }
  return count;
}

function hasTabInLeadingWhitespace(line: string): boolean {
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === "\t") {
      return true;
    }
    if (char !== " ") {
      return false;
    }
  }
  return false;
}

function stripInlineComment(raw: string): string {
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inDouble && char === "\\") {
      escaped = true;
      continue;
    }
    if (!inSingle && char === '"') {
      inDouble = !inDouble;
      continue;
    }
    if (!inDouble && char === "'") {
      inSingle = !inSingle;
      continue;
    }
    if (
      !inDouble &&
      !inSingle &&
      char === "#" &&
      (index === 0 || raw[index - 1] === " " || raw[index - 1] === "\t")
    ) {
      return raw.slice(0, index).trimEnd();
    }
  }

  return raw.trimEnd();
}

function parseQuotedString(
  raw: string,
  quote: "'" | '"',
  lineNumber: number,
): { readonly ok: true; readonly value: string } | YamlParseFailure {
  if (quote === "'") {
    let result = "";
    let closedAt = -1;
    for (let index = 1; index < raw.length; index += 1) {
      const char = raw[index];
      if (char === "'") {
        if (raw[index + 1] === "'") {
          result += "'";
          index += 1;
          continue;
        }
        closedAt = index;
        break;
      }
      result += char ?? "";
    }
    if (closedAt === -1) {
      return {
        ok: false,
        error: {
          message: "Unterminated single-quoted YAML string.",
          line: lineNumber,
        },
      };
    }
    const trailing = stripInlineComment(raw.slice(closedAt + 1)).trim();
    if (trailing.length > 0) {
      return {
        ok: false,
        error: {
          message: "Unexpected trailing characters after single-quoted string.",
          line: lineNumber,
        },
      };
    }
    return { ok: true, value: result };
  }

  let result = "";
  let closedAt = -1;
  for (let index = 1; index < raw.length; index += 1) {
    const char = raw[index];
    if (char === "\\") {
      const next = raw[index + 1];
      if (next === undefined) {
        return {
          ok: false,
          error: {
            message: "Trailing escape backslash in YAML double-quoted string.",
            line: lineNumber,
          },
        };
      }
      if (next === "n") {
        result += "\n";
      } else if (next === "t") {
        result += "\t";
      } else if (next === "r") {
        result += "\r";
      } else if (next === '"' || next === "\\" || next === "/") {
        result += next;
      } else {
        result += `\\${next}`;
      }
      index += 1;
      continue;
    }
    if (char === '"') {
      closedAt = index;
      break;
    }
    result += char ?? "";
  }

  if (closedAt === -1) {
    return {
      ok: false,
      error: {
        message: "Unterminated double-quoted YAML string.",
        line: lineNumber,
      },
    };
  }

  const trailing = stripInlineComment(raw.slice(closedAt + 1)).trim();
  if (trailing.length > 0) {
    return {
      ok: false,
      error: {
        message: "Unexpected trailing characters after double-quoted string.",
        line: lineNumber,
      },
    };
  }

  return { ok: true, value: result };
}

function splitFlowElements(
  inner: string,
  lineNumber: number,
):
  | { readonly ok: true; readonly elements: readonly string[] }
  | YamlParseFailure {
  const elements: string[] = [];
  let current = "";
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  let bracketDepth = 0;
  let braceDepth = 0;

  for (let index = 0; index < inner.length; index += 1) {
    const char = inner[index];
    if (escaped) {
      current += char ?? "";
      escaped = false;
      continue;
    }
    if (inDouble && char === "\\") {
      current += char;
      escaped = true;
      continue;
    }
    if (!inSingle && char === '"') {
      inDouble = !inDouble;
      current += char;
      continue;
    }
    if (!inDouble && char === "'") {
      inSingle = !inSingle;
      current += char;
      continue;
    }
    if (!inSingle && !inDouble) {
      if (char === "[") {
        bracketDepth += 1;
      } else if (char === "]") {
        bracketDepth -= 1;
      } else if (char === "{") {
        braceDepth += 1;
      } else if (char === "}") {
        braceDepth -= 1;
      } else if (char === "," && bracketDepth === 0 && braceDepth === 0) {
        elements.push(current.trim());
        current = "";
        continue;
      }
    }
    current += char ?? "";
  }

  if (inSingle || inDouble || bracketDepth !== 0 || braceDepth !== 0) {
    return {
      ok: false,
      error: {
        message: "Unterminated flow collection or quoted string in YAML.",
        line: lineNumber,
      },
    };
  }

  elements.push(current.trim());
  return { ok: true, elements };
}

function parseFlowArray(
  raw: string,
  lineNumber: number,
):
  | { readonly ok: true; readonly value: readonly YamlValue[] }
  | YamlParseFailure {
  const cleaned = stripInlineComment(raw).trim();
  if (!cleaned.endsWith("]")) {
    return {
      ok: false,
      error: {
        message: "Unterminated inline YAML array.",
        line: lineNumber,
      },
    };
  }

  const inner = cleaned.slice(1, -1).trim();
  if (inner.length === 0) {
    return { ok: true, value: [] };
  }

  const split = splitFlowElements(inner, lineNumber);
  if (!split.ok) {
    return split;
  }

  const items: YamlValue[] = [];
  for (const element of split.elements) {
    if (element.length === 0) {
      return {
        ok: false,
        error: {
          message: "Empty element in inline YAML array.",
          line: lineNumber,
        },
      };
    }
    const parsed = parseInlineValue(element, lineNumber);
    if (!parsed.ok) {
      return parsed;
    }
    items.push(parsed.value);
  }

  return { ok: true, value: items };
}

function parseFlowObject(
  raw: string,
  lineNumber: number,
): { readonly ok: true; readonly value: YamlObject } | YamlParseFailure {
  const cleaned = stripInlineComment(raw).trim();
  if (!cleaned.endsWith("}")) {
    return {
      ok: false,
      error: {
        message: "Unterminated inline YAML object.",
        line: lineNumber,
      },
    };
  }

  const inner = cleaned.slice(1, -1).trim();
  if (inner.length === 0) {
    return { ok: true, value: {} };
  }

  const split = splitFlowElements(inner, lineNumber);
  if (!split.ok) {
    return split;
  }

  const result: Record<string, YamlValue> = {};
  for (const entry of split.elements) {
    if (entry.length === 0) {
      return {
        ok: false,
        error: {
          message: "Empty entry in inline YAML object.",
          line: lineNumber,
        },
      };
    }
    const kv = splitMappingEntry(entry, lineNumber);
    if (kv === null) {
      return {
        ok: false,
        error: {
          message: `Invalid key-value pair "${entry}" in inline YAML object.`,
          line: lineNumber,
        },
      };
    }
    if (!kv.ok) {
      return kv;
    }
    if (Object.prototype.hasOwnProperty.call(result, kv.key)) {
      return {
        ok: false,
        error: {
          message: `Duplicate YAML key "${kv.key}" in inline object.`,
          line: lineNumber,
        },
      };
    }
    const parsedVal = parseInlineValue(kv.rawValue, lineNumber);
    if (!parsedVal.ok) {
      return parsedVal;
    }
    result[kv.key] = parsedVal.value;
  }

  return { ok: true, value: result };
}

function parseInlineValue(
  raw: string,
  lineNumber: number,
): { readonly ok: true; readonly value: YamlValue } | YamlParseFailure {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: true, value: null };
  }
  if (trimmed.startsWith('"')) {
    return parseQuotedString(trimmed, '"', lineNumber);
  }
  if (trimmed.startsWith("'")) {
    return parseQuotedString(trimmed, "'", lineNumber);
  }
  if (trimmed.startsWith("[")) {
    return parseFlowArray(trimmed, lineNumber);
  }
  if (trimmed.startsWith("{")) {
    return parseFlowObject(trimmed, lineNumber);
  }

  const cleaned = stripInlineComment(trimmed).trim();
  if (cleaned === "true") {
    return { ok: true, value: true };
  }
  if (cleaned === "false") {
    return { ok: true, value: false };
  }
  if (cleaned === "null" || cleaned === "~") {
    return { ok: true, value: null };
  }
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(cleaned)) {
    return { ok: true, value: Number(cleaned) };
  }
  return { ok: true, value: cleaned };
}

function splitMappingEntry(
  trimmedLine: string,
  lineNumber: number,
): SplitKeyValueResult | YamlParseFailure | null {
  if (trimmedLine.startsWith('"') || trimmedLine.startsWith("'")) {
    const quote = trimmedLine[0] as '"' | "'";
    let closedAt = -1;
    let escaped = false;
    for (let index = 1; index < trimmedLine.length; index += 1) {
      const char = trimmedLine[index];
      if (quote === '"' && escaped) {
        escaped = false;
        continue;
      }
      if (quote === '"' && char === "\\") {
        escaped = true;
        continue;
      }
      if (quote === "'" && char === "'" && trimmedLine[index + 1] === "'") {
        index += 1;
        continue;
      }
      if (char === quote) {
        closedAt = index;
        break;
      }
    }
    if (closedAt === -1) {
      return {
        ok: false,
        error: {
          message: "Unterminated quoted YAML key.",
          line: lineNumber,
        },
      };
    }

    const afterQuote = trimmedLine.slice(closedAt + 1);
    const colonMatch = /^\s*:(?:\s+(.*)|$)/.exec(afterQuote);
    if (colonMatch === null) {
      return null;
    }

    const parsedKey = parseQuotedString(
      trimmedLine.slice(0, closedAt + 1),
      quote,
      lineNumber,
    );
    if (!parsedKey.ok) {
      return parsedKey;
    }

    return {
      ok: true,
      key: parsedKey.value,
      rawValue: (colonMatch[1] ?? "").trim(),
    };
  }

  for (let index = 0; index < trimmedLine.length; index += 1) {
    const char = trimmedLine[index];
    if (char === ":") {
      const next = trimmedLine[index + 1];
      if (next === undefined || next === " " || next === "\t") {
        const key = trimmedLine.slice(0, index).trim();
        if (key.length === 0) {
          return {
            ok: false,
            error: {
              message: "Empty YAML mapping key.",
              line: lineNumber,
            },
          };
        }
        return {
          ok: true,
          key,
          rawValue: trimmedLine.slice(index + 1).trim(),
        };
      }
    }
  }

  return null;
}

function isBlockScalarHeader(rawValue: string): {
  readonly style: "|" | ">";
  readonly chomp: "clip" | "strip" | "keep";
  readonly explicitIndent: number | null;
} | null {
  const cleaned = stripInlineComment(rawValue).trim();
  const match = /^([|>])([+-]?)([1-9]?)$/.exec(cleaned);
  if (match === null) {
    const altMatch = /^([|>])([1-9])([+-]?)$/.exec(cleaned);
    if (altMatch === null) {
      return null;
    }
    const style = altMatch[1] as "|" | ">";
    const explicitIndent = Number(altMatch[2]);
    const chompChar = altMatch[3] ?? "";
    const chomp =
      chompChar === "-" ? "strip" : chompChar === "+" ? "keep" : "clip";
    return { style, chomp, explicitIndent };
  }

  const style = match[1] as "|" | ">";
  const chompChar = match[2] ?? "";
  const indentDigit = match[3] ?? "";
  const chomp =
    chompChar === "-" ? "strip" : chompChar === "+" ? "keep" : "clip";
  const explicitIndent = indentDigit.length > 0 ? Number(indentDigit) : null;
  return { style, chomp, explicitIndent };
}

function parseBlockScalar(
  cursor: ParserCursor,
  parentIndent: number,
  header: {
    readonly style: "|" | ">";
    readonly chomp: "clip" | "strip" | "keep";
    readonly explicitIndent: number | null;
  },
): { readonly ok: true; readonly value: string } | YamlParseFailure {
  const rawCollected: string[] = [];
  let blockIndent: number | null =
    header.explicitIndent !== null
      ? parentIndent + header.explicitIndent
      : null;

  while (cursor.index < cursor.lines.length) {
    const line = cursor.lines[cursor.index] ?? "";
    if (line.trim().length === 0) {
      rawCollected.push(line);
      cursor.index += 1;
      continue;
    }

    const indent = countLeadingSpaces(line);
    if (blockIndent === null) {
      if (indent <= parentIndent) {
        break;
      }
      blockIndent = indent;
    } else if (indent < blockIndent) {
      break;
    }

    rawCollected.push(line);
    cursor.index += 1;
  }

  if (blockIndent === null) {
    return {
      ok: true,
      value: header.chomp === "keep" ? "\n".repeat(rawCollected.length) : "",
    };
  }

  const resolvedIndent = blockIndent;
  let trailingBlankCount = 0;
  while (
    rawCollected.length > 0 &&
    (rawCollected[rawCollected.length - 1] ?? "").trim().length === 0
  ) {
    rawCollected.pop();
    trailingBlankCount += 1;
  }

  const strippedLines = rawCollected.map((line) => {
    if (line.trim().length === 0) {
      return line.length > resolvedIndent ? line.slice(resolvedIndent) : "";
    }
    return line.slice(resolvedIndent);
  });

  let body: string;
  if (header.style === "|") {
    body = strippedLines.join("\n");
  } else {
    const chunks: string[] = [];
    for (let idx = 0; idx < strippedLines.length; idx += 1) {
      const current = strippedLines[idx] ?? "";
      const prev = idx > 0 ? (strippedLines[idx - 1] ?? "") : null;
      if (idx === 0) {
        chunks.push(current);
      } else if (current.length === 0) {
        chunks.push("\n");
      } else if (prev !== null && prev.length === 0) {
        chunks.push(current);
      } else if (
        current.startsWith(" ") ||
        (prev !== null && prev.startsWith(" "))
      ) {
        chunks.push(`\n${current}`);
      } else {
        chunks.push(` ${current}`);
      }
    }
    body = chunks.join("");
  }

  if (header.chomp === "strip") {
    return { ok: true, value: body };
  }

  if (header.chomp === "keep") {
    const trailing =
      strippedLines.length > 0
        ? `\n${"\n".repeat(trailingBlankCount)}`
        : "\n".repeat(trailingBlankCount);
    return { ok: true, value: `${body}${trailing}` };
  }

  return {
    ok: true,
    value: strippedLines.length > 0 ? `${body}\n` : "",
  };
}

function skipBlankAndCommentLines(
  cursor: ParserCursor,
): YamlParseFailure | null {
  while (cursor.index < cursor.lines.length) {
    const line = cursor.lines[cursor.index] ?? "";
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      cursor.index += 1;
      continue;
    }
    if (hasTabInLeadingWhitespace(line)) {
      return {
        ok: false,
        error: {
          message: "Tabs are not permitted in YAML indentation.",
          line: cursor.index + 1,
        },
      };
    }
    break;
  }
  return null;
}

function isSequenceLine(trimmed: string): boolean {
  return trimmed === "-" || trimmed.startsWith("- ");
}

function parseValueForKey(
  cursor: ParserCursor,
  keyIndent: number,
  rawValue: string,
  lineNumber: number,
): { readonly ok: true; readonly value: YamlValue } | YamlParseFailure {
  const blockHeader = isBlockScalarHeader(rawValue);
  if (blockHeader !== null) {
    return parseBlockScalar(cursor, keyIndent, blockHeader);
  }

  const cleaned = stripInlineComment(rawValue).trim();
  if (cleaned.length > 0) {
    return parseInlineValue(rawValue, lineNumber);
  }

  const skipError = skipBlankAndCommentLines(cursor);
  if (skipError !== null) {
    return skipError;
  }
  if (cursor.index >= cursor.lines.length) {
    return { ok: true, value: null };
  }

  const nextLine = cursor.lines[cursor.index] ?? "";
  const nextIndent = countLeadingSpaces(nextLine);
  const nextTrimmed = nextLine.trim();

  if (nextIndent > keyIndent) {
    return parseNodeAtIndent(cursor, nextIndent);
  }
  if (nextIndent === keyIndent && isSequenceLine(nextTrimmed)) {
    return parseSequence(cursor, nextIndent);
  }

  return { ok: true, value: null };
}

function parseMapping(
  cursor: ParserCursor,
  mapIndent: number,
  initialEntry?: {
    readonly key: string;
    readonly rawValue: string;
    readonly lineNumber: number;
  },
): { readonly ok: true; readonly value: YamlObject } | YamlParseFailure {
  const obj: Record<string, YamlValue> = {};

  if (initialEntry !== undefined) {
    const parsedInitial = parseValueForKey(
      cursor,
      mapIndent,
      initialEntry.rawValue,
      initialEntry.lineNumber,
    );
    if (!parsedInitial.ok) {
      return parsedInitial;
    }
    obj[initialEntry.key] = parsedInitial.value;
  }

  while (cursor.index < cursor.lines.length) {
    const skipError = skipBlankAndCommentLines(cursor);
    if (skipError !== null) {
      return skipError;
    }
    if (cursor.index >= cursor.lines.length) {
      break;
    }

    const line = cursor.lines[cursor.index] ?? "";
    const trimmed = line.trim();
    if (trimmed === "..." || trimmed === "---") {
      break;
    }

    const indent = countLeadingSpaces(line);
    if (indent < mapIndent) {
      break;
    }
    if (indent > mapIndent) {
      return {
        ok: false,
        error: {
          message: "Unexpected indentation in YAML mapping.",
          line: cursor.index + 1,
        },
      };
    }

    if (isSequenceLine(trimmed)) {
      return {
        ok: false,
        error: {
          message: "Unexpected sequence item inside YAML mapping.",
          line: cursor.index + 1,
        },
      };
    }

    const lineNumber = cursor.index + 1;
    const kv = splitMappingEntry(trimmed, lineNumber);
    if (kv === null) {
      return {
        ok: false,
        error: {
          message: "Invalid YAML mapping entry; expected 'key: value'.",
          line: lineNumber,
        },
      };
    }
    if (!kv.ok) {
      return kv;
    }

    if (Object.prototype.hasOwnProperty.call(obj, kv.key)) {
      return {
        ok: false,
        error: {
          message: `Duplicate YAML key "${kv.key}".`,
          line: lineNumber,
        },
      };
    }

    cursor.index += 1;
    const parsedValue = parseValueForKey(
      cursor,
      mapIndent,
      kv.rawValue,
      lineNumber,
    );
    if (!parsedValue.ok) {
      return parsedValue;
    }
    obj[kv.key] = parsedValue.value;
  }

  return { ok: true, value: obj };
}

function parseSequence(
  cursor: ParserCursor,
  seqIndent: number,
):
  | { readonly ok: true; readonly value: readonly YamlValue[] }
  | YamlParseFailure {
  const items: YamlValue[] = [];

  while (cursor.index < cursor.lines.length) {
    const skipError = skipBlankAndCommentLines(cursor);
    if (skipError !== null) {
      return skipError;
    }
    if (cursor.index >= cursor.lines.length) {
      break;
    }

    const line = cursor.lines[cursor.index] ?? "";
    const trimmed = line.trim();
    if (trimmed === "..." || trimmed === "---") {
      break;
    }

    const indent = countLeadingSpaces(line);
    if (indent < seqIndent) {
      break;
    }
    if (indent > seqIndent) {
      return {
        ok: false,
        error: {
          message: "Unexpected indentation in YAML sequence.",
          line: cursor.index + 1,
        },
      };
    }

    if (!isSequenceLine(trimmed)) {
      break;
    }

    const lineNumber = cursor.index + 1;
    const afterDash = line.slice(seqIndent + 1);
    const spacesAfterDash = countLeadingSpaces(afterDash);
    const rest = afterDash.slice(spacesAfterDash);
    const itemIndent = seqIndent + 1 + spacesAfterDash;
    cursor.index += 1;

    const cleanedRest = stripInlineComment(rest).trim();
    if (cleanedRest.length === 0) {
      const nextSkipError = skipBlankAndCommentLines(cursor);
      if (nextSkipError !== null) {
        return nextSkipError;
      }
      if (cursor.index >= cursor.lines.length) {
        items.push(null);
        continue;
      }
      const nextLine = cursor.lines[cursor.index] ?? "";
      const nextIndent = countLeadingSpaces(nextLine);
      if (nextIndent <= seqIndent) {
        items.push(null);
        continue;
      }
      const nested = parseNodeAtIndent(cursor, nextIndent);
      if (!nested.ok) {
        return nested;
      }
      items.push(nested.value);
      continue;
    }

    const blockHeader = isBlockScalarHeader(rest);
    if (blockHeader !== null) {
      const parsedBlock = parseBlockScalar(cursor, seqIndent, blockHeader);
      if (!parsedBlock.ok) {
        return parsedBlock;
      }
      items.push(parsedBlock.value);
      continue;
    }

    const trimmedRest = rest.trim();
    if (!trimmedRest.startsWith("[") && !trimmedRest.startsWith("{")) {
      const kv = splitMappingEntry(trimmedRest, lineNumber);
      if (kv !== null) {
        if (!kv.ok) {
          return kv;
        }
        const parsedMap = parseMapping(cursor, itemIndent, {
          key: kv.key,
          rawValue: kv.rawValue,
          lineNumber,
        });
        if (!parsedMap.ok) {
          return parsedMap;
        }
        items.push(parsedMap.value);
        continue;
      }
    }

    const parsedScalar = parseInlineValue(rest, lineNumber);
    if (!parsedScalar.ok) {
      return parsedScalar;
    }
    items.push(parsedScalar.value);
  }

  return { ok: true, value: items };
}

function parseNodeAtIndent(
  cursor: ParserCursor,
  indent: number,
): { readonly ok: true; readonly value: YamlValue } | YamlParseFailure {
  const line = cursor.lines[cursor.index] ?? "";
  const trimmed = line.trim();
  const lineNumber = cursor.index + 1;

  if (isSequenceLine(trimmed)) {
    return parseSequence(cursor, indent);
  }

  if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) {
    const kv = splitMappingEntry(trimmed, lineNumber);
    if (kv !== null) {
      if (!kv.ok) {
        return kv;
      }
      return parseMapping(cursor, indent);
    }
  }

  cursor.index += 1;
  return parseInlineValue(trimmed, lineNumber);
}

export function parseYaml(content: string): YamlParseResult {
  const normalized = normalizeLineEndings(stripBom(content));
  const lines = normalized.split("\n");
  const cursor: ParserCursor = { lines, index: 0 };

  const initialSkip = skipBlankAndCommentLines(cursor);
  if (initialSkip !== null) {
    return initialSkip;
  }

  if (
    cursor.index < lines.length &&
    (lines[cursor.index] ?? "").trim() === "---"
  ) {
    cursor.index += 1;
    const afterMarkerSkip = skipBlankAndCommentLines(cursor);
    if (afterMarkerSkip !== null) {
      return afterMarkerSkip;
    }
  }

  if (cursor.index >= lines.length) {
    return {
      ok: false,
      error: {
        message: "YAML document is empty.",
        line: 1,
      },
    };
  }

  const rootLine = lines[cursor.index] ?? "";
  const rootIndent = countLeadingSpaces(rootLine);
  const parsed = parseNodeAtIndent(cursor, rootIndent);
  if (!parsed.ok) {
    return parsed;
  }

  const trailingSkip = skipBlankAndCommentLines(cursor);
  if (trailingSkip !== null) {
    return trailingSkip;
  }

  if (cursor.index < lines.length) {
    const leftover = (lines[cursor.index] ?? "").trim();
    if (leftover !== "...") {
      return {
        ok: false,
        error: {
          message: "Unexpected trailing YAML content or invalid indentation.",
          line: cursor.index + 1,
        },
      };
    }
  }

  return { ok: true, data: parsed.value };
}
