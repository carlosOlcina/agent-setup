import { normalizeLineEndings } from "./markdown.js";

export type FrontmatterScalar = string | boolean | number;
export type FrontmatterObject = Readonly<Record<string, FrontmatterScalar>>;
export type FrontmatterValue =
  FrontmatterScalar | readonly string[] | readonly FrontmatterObject[];

export interface FrontmatterParseError {
  readonly message: string;
  readonly line: number;
}

export interface FrontmatterParseSuccess {
  readonly ok: true;
  readonly data: Readonly<Record<string, FrontmatterValue>>;
  readonly body: string;
  readonly bodyStartLine: number;
}

export interface FrontmatterParseFailure {
  readonly ok: false;
  readonly error: FrontmatterParseError;
}

export type FrontmatterParseResult =
  FrontmatterParseSuccess | FrontmatterParseFailure;

function stripBom(content: string): string {
  return content.startsWith("\uFEFF") ? content.slice(1) : content;
}

function parseQuotedString(
  raw: string,
  quote: "'" | '"',
  lineNumber: number,
): { readonly ok: true; readonly value: string } | FrontmatterParseFailure {
  if (raw.length < 2 || !raw.endsWith(quote)) {
    return {
      ok: false,
      error: {
        message: `Unterminated ${quote === '"' ? "double" : "single"}-quoted YAML string.`,
        line: lineNumber,
      },
    };
  }

  const inner = raw.slice(1, -1);
  if (quote === "'") {
    return { ok: true, value: inner.replace(/''/g, "'") };
  }

  let result = "";
  for (let index = 0; index < inner.length; index += 1) {
    const char = inner[index];
    if (char === "\\") {
      const next = inner[index + 1];
      if (next === undefined) {
        return {
          ok: false,
          error: {
            message: "Trailing escape backslash in YAML string.",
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
      } else if (next === '"' || next === "\\") {
        result += next;
      } else {
        result += `\\${next}`;
      }
      index += 1;
    } else if (char === '"') {
      return {
        ok: false,
        error: {
          message: "Unescaped double quote inside YAML string.",
          line: lineNumber,
        },
      };
    } else {
      result += char ?? "";
    }
  }

  return { ok: true, value: result };
}

function parseStrictScalar(
  raw: string,
  lineNumber: number,
):
  | { readonly ok: true; readonly value: FrontmatterScalar }
  | FrontmatterParseFailure {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      error: {
        message: "Missing YAML scalar value.",
        line: lineNumber,
      },
    };
  }
  if (trimmed.startsWith('"')) {
    return parseQuotedString(trimmed, '"', lineNumber);
  }
  if (trimmed.startsWith("'")) {
    return parseQuotedString(trimmed, "'", lineNumber);
  }
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    return {
      ok: false,
      error: {
        message:
          "Nested collections are not permitted in frontmatter object fields.",
        line: lineNumber,
      },
    };
  }
  if (trimmed === "true") {
    return { ok: true, value: true };
  }
  if (trimmed === "false") {
    return { ok: true, value: false };
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return { ok: true, value: Number(trimmed) };
  }
  return { ok: true, value: trimmed };
}

function splitTopLevelCommas(
  inner: string,
  lineNumber: number,
):
  | { readonly ok: true; readonly parts: readonly string[] }
  | FrontmatterParseFailure {
  const parts: string[] = [];
  let current = "";
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  let braceDepth = 0;
  let bracketDepth = 0;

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
      if (char === "{") {
        braceDepth += 1;
      } else if (char === "}") {
        braceDepth -= 1;
      } else if (char === "[") {
        bracketDepth += 1;
      } else if (char === "]") {
        bracketDepth -= 1;
      } else if (char === "," && braceDepth === 0 && bracketDepth === 0) {
        parts.push(current.trim());
        current = "";
        continue;
      }
    }
    current += char ?? "";
  }

  if (inSingle || inDouble || braceDepth !== 0 || bracketDepth !== 0) {
    return {
      ok: false,
      error: {
        message: "Unterminated quote or flow delimiter in YAML frontmatter.",
        line: lineNumber,
      },
    };
  }

  parts.push(current.trim());
  return { ok: true, parts };
}

function parseInlineObject(
  raw: string,
  lineNumber: number,
):
  | { readonly ok: true; readonly value: FrontmatterObject }
  | FrontmatterParseFailure {
  if (!raw.startsWith("{") || !raw.endsWith("}")) {
    return {
      ok: false,
      error: {
        message: "Unterminated inline YAML object.",
        line: lineNumber,
      },
    };
  }

  const inner = raw.slice(1, -1).trim();
  if (inner.length === 0) {
    return { ok: true, value: {} };
  }

  const split = splitTopLevelCommas(inner, lineNumber);
  if (!split.ok) {
    return split;
  }

  const obj: Record<string, FrontmatterScalar> = {};
  for (const entry of split.parts) {
    if (entry.length === 0) {
      return {
        ok: false,
        error: {
          message: "Empty entry in inline YAML object.",
          line: lineNumber,
        },
      };
    }

    const colonIndex = entry.indexOf(":");
    if (colonIndex <= 0) {
      return {
        ok: false,
        error: {
          message: `Invalid key-value pair "${entry}" in inline YAML object.`,
          line: lineNumber,
        },
      };
    }

    const key = entry.slice(0, colonIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key)) {
      return {
        ok: false,
        error: {
          message: `Invalid YAML object key "${key}".`,
          line: lineNumber,
        },
      };
    }

    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      return {
        ok: false,
        error: {
          message: `Duplicate YAML object key "${key}".`,
          line: lineNumber,
        },
      };
    }

    const parsedValue = parseStrictScalar(
      entry.slice(colonIndex + 1),
      lineNumber,
    );
    if (!parsedValue.ok) {
      return parsedValue;
    }
    obj[key] = parsedValue.value;
  }

  return { ok: true, value: obj };
}

function parseInlineArray(
  raw: string,
  lineNumber: number,
):
  | {
      readonly ok: true;
      readonly value: readonly string[] | readonly FrontmatterObject[];
    }
  | FrontmatterParseFailure {
  if (!raw.endsWith("]")) {
    return {
      ok: false,
      error: {
        message: "Unterminated inline YAML array.",
        line: lineNumber,
      },
    };
  }

  const inner = raw.slice(1, -1).trim();
  if (inner.length === 0) {
    return { ok: true, value: [] };
  }

  const split = splitTopLevelCommas(inner, lineNumber);
  if (!split.ok) {
    return split;
  }

  const hasObjectItem = split.parts.some((part) => part.startsWith("{"));
  if (hasObjectItem) {
    const objects: FrontmatterObject[] = [];
    for (const part of split.parts) {
      if (!part.startsWith("{")) {
        return {
          ok: false,
          error: {
            message:
              "Cannot mix scalar and object elements in inline YAML array.",
            line: lineNumber,
          },
        };
      }
      const parsedObj = parseInlineObject(part, lineNumber);
      if (!parsedObj.ok) {
        return parsedObj;
      }
      objects.push(parsedObj.value);
    }
    return { ok: true, value: objects };
  }

  const items: string[] = [];
  for (const part of split.parts) {
    if (part.length === 0) {
      return {
        ok: false,
        error: {
          message: "Empty element in inline YAML array.",
          line: lineNumber,
        },
      };
    }
    if (part.startsWith('"') || part.startsWith("'")) {
      const parsed = parseQuotedString(part, part[0] as '"' | "'", lineNumber);
      if (!parsed.ok) {
        return parsed;
      }
      items.push(parsed.value);
    } else {
      items.push(part);
    }
  }

  return { ok: true, value: items };
}

function parseScalarOrInlineValue(
  raw: string,
  lineNumber: number,
):
  | { readonly ok: true; readonly value: FrontmatterValue }
  | FrontmatterParseFailure {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"')) {
    return parseQuotedString(trimmed, '"', lineNumber);
  }
  if (trimmed.startsWith("'")) {
    return parseQuotedString(trimmed, "'", lineNumber);
  }
  if (trimmed.startsWith("[")) {
    return parseInlineArray(trimmed, lineNumber);
  }
  if (trimmed === "true") {
    return { ok: true, value: true };
  }
  if (trimmed === "false") {
    return { ok: true, value: false };
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return { ok: true, value: Number(trimmed) };
  }
  return { ok: true, value: trimmed };
}

function matchObjectFieldLine(
  trimmed: string,
): { readonly key: string; readonly rawValue: string } | null {
  const match = /^([A-Za-z_][A-Za-z0-9_-]*)\s*:(?:\s+(.*)|$)/.exec(trimmed);
  if (match?.[1] === undefined) {
    return null;
  }
  return {
    key: match[1],
    rawValue: (match[2] ?? "").trim(),
  };
}

export function parseYamlFrontmatter(content: string): FrontmatterParseResult {
  const normalized = normalizeLineEndings(stripBom(content));
  const lines = normalized.split("\n");

  if (lines[0]?.trim() !== "---") {
    return {
      ok: false,
      error: {
        message: "Missing opening YAML frontmatter delimiter '---'.",
        line: 1,
      },
    };
  }

  let closingLineIndex = -1;
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index]?.trim() === "---") {
      closingLineIndex = index;
      break;
    }
  }

  if (closingLineIndex === -1) {
    return {
      ok: false,
      error: {
        message: "Missing closing YAML frontmatter delimiter '---'.",
        line: 1,
      },
    };
  }

  const data: Record<string, FrontmatterValue> = {};
  let activeListKey: string | null = null;
  let activeListKind: "unknown" | "string" | "object" = "unknown";
  let activeStringList: string[] | null = null;
  let activeObjectList: Record<string, FrontmatterScalar>[] | null = null;
  let activeObject: Record<string, FrontmatterScalar> | null = null;
  let activeObjectIndent = -1;
  let activeListDashIndent = -1;

  for (let index = 1; index < closingLineIndex; index += 1) {
    const lineNumber = index + 1;
    const rawLine = lines[index] ?? "";

    if (rawLine.includes("\t")) {
      return {
        ok: false,
        error: {
          message: "Tabs are not permitted in YAML frontmatter indentation.",
          line: lineNumber,
        },
      };
    }

    const trimmed = rawLine.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }

    const listMatch = /^(\s+)-(\s+)(.+)$/.exec(rawLine);
    if (listMatch !== null) {
      if (activeListKey === null) {
        return {
          ok: false,
          error: {
            message: "YAML list item found without a preceding list key.",
            line: lineNumber,
          },
        };
      }

      const dashIndent = (listMatch[1] ?? "").length;
      const spacesAfterDash = (listMatch[2] ?? "").length;
      if (activeListDashIndent === -1) {
        activeListDashIndent = dashIndent;
      } else if (dashIndent !== activeListDashIndent) {
        return {
          ok: false,
          error: {
            message: "Inconsistent indentation in YAML frontmatter list.",
            line: lineNumber,
          },
        };
      }

      const rawItem = (listMatch[3] ?? "").trim();

      if (rawItem.startsWith("{")) {
        if (activeListKind === "string") {
          return {
            ok: false,
            error: {
              message:
                "Cannot mix scalar and object items in YAML frontmatter list.",
              line: lineNumber,
            },
          };
        }
        const parsedObj = parseInlineObject(rawItem, lineNumber);
        if (!parsedObj.ok) {
          return parsedObj;
        }
        if (activeObjectList === null) {
          activeObjectList = [];
          data[activeListKey] = activeObjectList;
        }
        activeListKind = "object";
        activeObjectList.push({ ...parsedObj.value });
        activeObject = null;
        activeObjectIndent = -1;
        continue;
      }

      const fieldMatch = matchObjectFieldLine(rawItem);
      if (fieldMatch !== null) {
        if (activeListKind === "string") {
          return {
            ok: false,
            error: {
              message:
                "Cannot mix scalar and object items in YAML frontmatter list.",
              line: lineNumber,
            },
          };
        }
        const parsedFieldVal = parseStrictScalar(
          fieldMatch.rawValue,
          lineNumber,
        );
        if (!parsedFieldVal.ok) {
          return parsedFieldVal;
        }
        if (activeObjectList === null) {
          activeObjectList = [];
          data[activeListKey] = activeObjectList;
        }
        activeListKind = "object";
        const newObj: Record<string, FrontmatterScalar> = {
          [fieldMatch.key]: parsedFieldVal.value,
        };
        activeObjectList.push(newObj);
        activeObject = newObj;
        activeObjectIndent = dashIndent + 1 + spacesAfterDash;
        continue;
      }

      if (activeListKind === "object") {
        return {
          ok: false,
          error: {
            message:
              "Cannot mix object and scalar items in YAML frontmatter list.",
            line: lineNumber,
          },
        };
      }

      const parsedItem = parseScalarOrInlineValue(rawItem, lineNumber);
      if (!parsedItem.ok) {
        return parsedItem;
      }
      if (Array.isArray(parsedItem.value)) {
        return {
          ok: false,
          error: {
            message: "Nested arrays are not supported in agent frontmatter.",
            line: lineNumber,
          },
        };
      }
      if (activeStringList === null) {
        activeStringList = [];
        data[activeListKey] = activeStringList;
      }
      activeListKind = "string";
      activeStringList.push(String(parsedItem.value));
      activeObject = null;
      activeObjectIndent = -1;
      continue;
    }

    const leadingSpacesMatch = /^(\s+)/.exec(rawLine);
    if (leadingSpacesMatch !== null) {
      const indent = (leadingSpacesMatch[1] ?? "").length;
      if (activeObject !== null && indent === activeObjectIndent) {
        const fieldMatch = matchObjectFieldLine(trimmed);
        if (fieldMatch === null) {
          return {
            ok: false,
            error: {
              message:
                "Invalid YAML object field inside list item; expected 'key: value'.",
              line: lineNumber,
            },
          };
        }
        if (
          Object.prototype.hasOwnProperty.call(activeObject, fieldMatch.key)
        ) {
          return {
            ok: false,
            error: {
              message: `Duplicate YAML object field "${fieldMatch.key}".`,
              line: lineNumber,
            },
          };
        }
        const parsedFieldVal = parseStrictScalar(
          fieldMatch.rawValue,
          lineNumber,
        );
        if (!parsedFieldVal.ok) {
          return parsedFieldVal;
        }
        activeObject[fieldMatch.key] = parsedFieldVal.value;
        continue;
      }

      return {
        ok: false,
        error: {
          message: "Unexpected indentation in YAML frontmatter.",
          line: lineNumber,
        },
      };
    }

    activeListKey = null;
    activeListKind = "unknown";
    activeStringList = null;
    activeObjectList = null;
    activeObject = null;
    activeObjectIndent = -1;
    activeListDashIndent = -1;

    const colonIndex = rawLine.indexOf(":");
    if (colonIndex <= 0) {
      return {
        ok: false,
        error: {
          message: "Invalid YAML key-value syntax; expected 'key: value'.",
          line: lineNumber,
        },
      };
    }

    const key = rawLine.slice(0, colonIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key)) {
      return {
        ok: false,
        error: {
          message: `Invalid YAML key "${key}".`,
          line: lineNumber,
        },
      };
    }

    if (Object.prototype.hasOwnProperty.call(data, key)) {
      return {
        ok: false,
        error: {
          message: `Duplicate YAML key "${key}".`,
          line: lineNumber,
        },
      };
    }

    const rawValue = rawLine.slice(colonIndex + 1).trim();
    if (rawValue.length === 0) {
      const placeholderList: string[] = [];
      data[key] = placeholderList;
      activeListKey = key;
      activeListKind = "unknown";
      activeStringList = placeholderList;
      activeObjectList = null;
      activeObject = null;
      activeObjectIndent = -1;
      activeListDashIndent = -1;
      continue;
    }

    const parsedValue = parseScalarOrInlineValue(rawValue, lineNumber);
    if (!parsedValue.ok) {
      return parsedValue;
    }
    data[key] = parsedValue.value;
  }

  const body = lines.slice(closingLineIndex + 1).join("\n");
  return {
    ok: true,
    data,
    body,
    bodyStartLine: closingLineIndex + 2,
  };
}
