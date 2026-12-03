import type { ConfigConflictItem } from "../interfaces/index.js";

function formatConflictLine(item: ConfigConflictItem): string {
  const location =
    item.line !== undefined
      ? `${item.filePath}:${String(item.line)}`
      : item.filePath;
  return `- [${item.kind}] ${location} — ${item.message}`;
}

export class ConfigConflictError extends Error {
  readonly exitCode = 1 as const;
  readonly conflicts: readonly ConfigConflictItem[];

  constructor(conflicts: readonly ConfigConflictItem[], message?: string) {
    const summary =
      message ??
      `Detected ${String(conflicts.length)} configuration conflict(s):\n${conflicts.map(formatConflictLine).join("\n")}`;
    super(summary);
    this.name = "ConfigConflictError";
    this.conflicts = [...conflicts];
  }
}
