export type GuideBlock =
  | { readonly type: "paragraph"; readonly text: string }
  | { readonly type: "code"; readonly language: string; readonly text: string }
  | { readonly type: "link"; readonly label: string; readonly href: string };

export interface GuideSection {
  readonly heading: string;
  readonly blocks: readonly GuideBlock[];
}

export interface Guide {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly keywords: readonly string[];
  readonly sections: readonly GuideSection[];
}

export interface GuideMatch {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly path: string;
}
