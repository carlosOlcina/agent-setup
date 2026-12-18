import { DOCS_PATH } from "./const/index.ts";
import type { PlatformId } from "./interfaces/index.ts";
import { gettingStarted } from "./content/getting-started.ts";
import { cliReference } from "./content/cli-reference.ts";
import { configuration } from "./content/configuration.ts";
import { sddWorkflow } from "./content/sdd-workflow.ts";
import { platformGuides } from "./content/platform-guides.ts";
import { formatGuideMarkdown } from "./format-guide.ts";
import type { Guide, GuideMatch } from "./interfaces/index.ts";

export const guides: readonly Guide[] = [
  gettingStarted,
  cliReference,
  configuration,
  sddWorkflow,
  ...platformGuides,
];

export function guidePath(id: string): string {
  return `${DOCS_PATH}/guides/${id}`;
}

export function getGuide(id: string): Guide | undefined {
  return guides.find((guide) => guide.id === id);
}

export function getPlatformGuide(platform: PlatformId): Guide {
  const guide = getGuide(`platform-${platform}`);
  if (!guide) throw new Error("Unknown platform");
  return guide;
}

export function searchGuides(query: string): readonly GuideMatch[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return guides
    .filter((guide) => {
      const text = [formatGuideMarkdown(guide), ...guide.keywords]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => text.includes(term));
    })
    .map(({ id, title, summary }) => ({
      id,
      title,
      summary,
      path: guidePath(id),
    }));
}
