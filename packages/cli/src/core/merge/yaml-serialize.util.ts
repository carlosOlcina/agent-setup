export function isYamlRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatYamlScalar(value: string | number | boolean | null): string {
  if (value === null) {
    return "null";
  }
  if (typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }
  const safeBare =
    /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(value) &&
    value !== "true" &&
    value !== "false" &&
    value !== "null" &&
    value !== "~";
  if (safeBare) {
    return value;
  }
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t");
  return `"${escaped}"`;
}

function formatYamlKey(key: string): string {
  return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(key) ? key : formatYamlScalar(key);
}

function appendYamlKeyValue(
  linePrefix: string,
  value: unknown,
  nestedIndent: number,
  lines: string[],
): void {
  if (
    typeof value === "string" &&
    value.includes("\n") &&
    !value.endsWith("\n\n")
  ) {
    const chomp = value.endsWith("\n") ? "|" : "|-";
    const bodyLines = (value.endsWith("\n") ? value.slice(0, -1) : value).split(
      "\n",
    );
    const needsIndent =
      bodyLines.find((line) => line.length > 0)?.startsWith(" ") ?? false;
    lines.push(`${linePrefix} ${needsIndent ? `${chomp}2` : chomp}`);
    for (const line of bodyLines) {
      lines.push(line.length === 0 ? "" : `${" ".repeat(nestedIndent)}${line}`);
    }
    return;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      lines.push(`${linePrefix} []`);
      return;
    }
    lines.push(linePrefix);
    appendYamlSequence(value, nestedIndent, lines);
    return;
  }

  if (isYamlRecord(value)) {
    if (Object.keys(value).length === 0) {
      lines.push(`${linePrefix} {}`);
      return;
    }
    lines.push(linePrefix);
    appendYamlMapping(value, nestedIndent, lines);
    return;
  }

  lines.push(
    `${linePrefix} ${formatYamlScalar(value as string | number | boolean | null)}`,
  );
}

function appendYamlSequence(
  items: readonly unknown[],
  indent: number,
  lines: string[],
): void {
  const pad = " ".repeat(indent);
  for (const item of items) {
    if (isYamlRecord(item)) {
      const entries = Object.entries(item).filter(
        ([key, val]) =>
          key !== "__proto__" &&
          key !== "constructor" &&
          key !== "prototype" &&
          val !== undefined,
      );
      if (entries.length === 0) {
        lines.push(`${pad}- {}`);
        continue;
      }
      const [firstKey, firstVal] = entries[0]!;
      appendYamlKeyValue(
        `${pad}- ${formatYamlKey(firstKey)}:`,
        firstVal,
        indent + 4,
        lines,
      );
      if (entries.length > 1) {
        appendYamlMapping(
          Object.fromEntries(entries.slice(1)),
          indent + 2,
          lines,
        );
      }
    } else if (Array.isArray(item)) {
      if (item.length === 0) {
        lines.push(`${pad}- []`);
      } else {
        lines.push(`${pad}-`);
        appendYamlSequence(item, indent + 2, lines);
      }
    } else {
      lines.push(
        `${pad}- ${formatYamlScalar(item as string | number | boolean | null)}`,
      );
    }
  }
}

export function appendYamlMapping(
  obj: Readonly<Record<string, unknown>>,
  indent: number,
  lines: string[],
): void {
  const pad = " ".repeat(indent);
  for (const [key, value] of Object.entries(obj)) {
    if (
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype" ||
      value === undefined
    ) {
      continue;
    }
    appendYamlKeyValue(
      `${pad}${formatYamlKey(key)}:`,
      value,
      indent + 2,
      lines,
    );
  }
}

export function serializeYamlMapping(
  obj: Readonly<Record<string, unknown>>,
): string {
  const lines: string[] = [];
  appendYamlMapping(obj, 0, lines);
  return `${lines.join("\n")}\n`;
}
