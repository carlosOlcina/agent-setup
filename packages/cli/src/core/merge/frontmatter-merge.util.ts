import { ConfigConflictError } from "../../errors/index.js";
import type {
  AgentPlatform,
  ConfigConflictItem,
  PlatformPreparedContent,
} from "../../interfaces/index.js";
import { parseFrontmatterDocument } from "../../validator/parsers.js";

function formatFrontmatterScalar(value: string | number | boolean): string {
  if (typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }
  const safeBare =
    /^[A-Za-z0-9_.\s/-]+$/.test(value) &&
    value.trim().length > 0 &&
    !["true", "false"].includes(value) &&
    !/^-?\d+(?:\.\d+)?$/.test(value) &&
    !value.includes(":");
  if (safeBare) {
    return value;
  }
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
}

function serializeFrontmatter(data: Readonly<Record<string, unknown>>): string {
  const lines: string[] = ["---"];
  for (const [key, value] of Object.entries(data)) {
    if (
      ["__proto__", "constructor", "prototype"].includes(key) ||
      value === undefined
    ) {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        lines.push(`${key}: []`);
        continue;
      }
      lines.push(`${key}:`);
      for (const item of value) {
        if (typeof item === "object" && item !== null && !Array.isArray(item)) {
          const entries = Object.entries(item as Record<string, unknown>);
          if (entries.length > 0) {
            const [firstKey, firstVal] = entries[0]!;
            lines.push(
              `  - ${firstKey}: ${formatFrontmatterScalar(firstVal as string | number | boolean)}`,
            );
            for (const [subKey, subVal] of entries.slice(1)) {
              lines.push(
                `    ${subKey}: ${formatFrontmatterScalar(subVal as string | number | boolean)}`,
              );
            }
          }
        } else {
          lines.push(
            `  - ${formatFrontmatterScalar(item as string | number | boolean)}`,
          );
        }
      }
      continue;
    }
    lines.push(
      `${key}: ${formatFrontmatterScalar(value as string | number | boolean)}`,
    );
  }
  lines.push("---");
  return lines.join("\n");
}

export function mergeFrontmatterMarkdownRule(options: {
  readonly filePath: string;
  readonly platform: AgentPlatform;
  readonly templateContent: string;
  readonly existingContent: string;
  readonly requiredBooleanKey?: {
    readonly key: string;
    readonly expected: unknown;
  };
  readonly mergeBody: (
    templateBody: string,
    existingBody: string,
  ) => PlatformPreparedContent;
}): PlatformPreparedContent {
  const parsedTpl = parseFrontmatterDocument(options.templateContent);
  if (!parsedTpl.ok) {
    throw new ConfigConflictError([
      {
        kind: "malformed_config",
        filePath: options.filePath,
        platform: options.platform,
        line: parsedTpl.error.line,
        message: `Malformed template frontmatter in "${options.filePath}": ${parsedTpl.error.message}`,
      },
    ]);
  }
  const parsedExisting = parseFrontmatterDocument(options.existingContent);
  if (!parsedExisting.ok) {
    throw new ConfigConflictError([
      {
        kind: "malformed_config",
        filePath: options.filePath,
        platform: options.platform,
        line: parsedExisting.error.line,
        message: `Malformed YAML frontmatter in "${options.filePath}": ${parsedExisting.error.message}`,
      },
    ]);
  }

  const existingFm = parsedExisting.data.data;
  const conflicts: ConfigConflictItem[] = [];
  if (options.requiredBooleanKey !== undefined) {
    const { key, expected } = options.requiredBooleanKey;
    if (Object.hasOwn(existingFm, key) && existingFm[key] !== expected) {
      conflicts.push({
        kind: "setting_conflict",
        filePath: options.filePath,
        platform: options.platform,
        keyOrSymbol: key,
        message: `Existing frontmatter "${key}" (${String(existingFm[key])}) conflicts with required "${String(expected)}".`,
      });
    }
  }
  if (
    Object.hasOwn(existingFm, "description") &&
    (typeof existingFm.description !== "string" ||
      existingFm.description.trim().length === 0)
  ) {
    conflicts.push({
      kind: "setting_conflict",
      filePath: options.filePath,
      platform: options.platform,
      keyOrSymbol: "description",
      message: 'Existing frontmatter "description" must be a non-empty string.',
    });
  }
  if (conflicts.length > 0) {
    throw new ConfigConflictError(conflicts);
  }

  const mergedFm = { ...parsedTpl.data.data, ...existingFm };
  const mergedBody = options.mergeBody(
    parsedTpl.data.body,
    parsedExisting.data.body,
  );
  const serialized = `${serializeFrontmatter(mergedFm)}\n\n${mergedBody.content.replace(/^\n+/, "")}`;
  const roundTrip = parseFrontmatterDocument(serialized);
  if (!roundTrip.ok) {
    throw new ConfigConflictError([
      {
        kind: "malformed_config",
        filePath: options.filePath,
        platform: options.platform,
        line: roundTrip.error.line,
        message: `Unable to serialize merged frontmatter for "${options.filePath}": ${roundTrip.error.message}`,
      },
    ]);
  }
  return {
    content: serialized,
    preservesManagedBlocks: mergedBody.preservesManagedBlocks,
  };
}
