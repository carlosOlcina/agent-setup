import type { ManagedBlock } from "../interfaces/index.js";

const MANAGED_BLOCK_CAPTURE_REGEX =
  /<!--\s*BEGIN:([A-Za-z0-9_-]+)\s*-->[\s\S]*?<!--\s*END:\1\s*-->/g;

const MANAGED_BLOCK_WITH_SEPARATOR_REGEX =
  /<!--\s*BEGIN:([A-Za-z0-9_-]+)\s*-->[\s\S]*?<!--\s*END:\1\s*-->(?:\n[ \t]*\n?[ \t]*---[ \t]*(?=\n|$))?/g;

function normalizeLineEndings(content: string): string {
  return content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function extractManagedBlocks(
  markdown: string,
): readonly ManagedBlock[] {
  const normalized = normalizeLineEndings(markdown);
  const blocks: ManagedBlock[] = [];
  const seenIds = new Set<string>();

  MANAGED_BLOCK_CAPTURE_REGEX.lastIndex = 0;
  for (const match of normalized.matchAll(MANAGED_BLOCK_CAPTURE_REGEX)) {
    const raw = match[0];
    const id = match[1];
    if (id === undefined || raw === undefined || seenIds.has(id)) {
      continue;
    }
    seenIds.add(id);
    blocks.push({ id, raw });
  }

  return blocks;
}

export function preserveManagedBlocks(
  existingContent: string | undefined,
  nextContent: string,
): string {
  if (existingContent === undefined || existingContent.length === 0) {
    return nextContent;
  }

  const extracted = extractManagedBlocks(existingContent);
  if (extracted.length === 0) {
    return nextContent;
  }

  const preservedIds = new Set(extracted.map((block) => block.id));
  const normalizedNext = normalizeLineEndings(nextContent);

  MANAGED_BLOCK_WITH_SEPARATOR_REGEX.lastIndex = 0;
  const cleanedNext = normalizedNext
    .replace(MANAGED_BLOCK_WITH_SEPARATOR_REGEX, (fullMatch, id: string) => {
      return preservedIds.has(id) ? "" : fullMatch;
    })
    .replace(/^\n+/, "");

  const blocksSection = extracted.map((block) => block.raw).join("\n\n");
  if (cleanedNext.length === 0) {
    return `${blocksSection}\n`;
  }

  return `${blocksSection}\n\n---\n\n${cleanedNext}`;
}
