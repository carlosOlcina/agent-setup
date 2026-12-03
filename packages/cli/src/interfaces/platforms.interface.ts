export type AgentPlatform =
  | "agents"
  | "claude"
  | "codex"
  | "gemini"
  | "opencode"
  | "dsh"
  | "junie"
  | "cursor"
  | "github";

export type SddAgentName =
  "leader" | "spec_author" | "implementer" | "reviewer" | "commiter";

export interface PlatformMetadata {
  readonly id: AgentPlatform;
  readonly label: string;
  readonly toolsSummary: string;
  readonly projectDir: string;
  readonly entryFile?: string;
}

export interface PlatformTemplateEntry {
  readonly templateRel: string;
  readonly projectRel: string;
}

export interface PlatformContentContext {
  readonly entry: PlatformTemplateEntry;
  readonly templateContent: string;
  readonly action: "create" | "overwrite";
  readonly existingContent?: string;
}

export interface PlatformStrategy {
  readonly id: AgentPlatform;
  readonly metadata: PlatformMetadata;
  readonly getTemplateEntries: () => readonly PlatformTemplateEntry[];
  readonly prepareContent: (context: PlatformContentContext) => {
    readonly content: string;
    readonly preservesManagedBlocks: boolean;
  };
}

export type PlatformInstallStrategyRegistry = ReadonlyMap<
  AgentPlatform,
  PlatformStrategy
>;
