import type { Guide, GuideBlock } from "./interfaces/guide.interface.ts";

function formatBlock(block: GuideBlock): string {
  switch (block.type) {
    case "paragraph":
      return block.text;
    case "code":
      return `\`\`\`${block.language}\n${block.text}\n\`\`\``;
    case "link":
      return `[${block.label}](${block.href})`;
  }
}

export function formatGuideMarkdown(guide: Guide): string {
  return [
    `# ${guide.title}`,
    guide.summary,
    ...guide.sections.flatMap((section) => [
      `## ${section.heading}`,
      ...section.blocks.map(formatBlock),
    ]),
  ].join("\n\n");
}
