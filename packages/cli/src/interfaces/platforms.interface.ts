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

export interface PlatformPreparedContent {
  readonly content: string;
  readonly preservesManagedBlocks: boolean;
}

export interface PlatformAuxiliaryContext {
  readonly rootDir: string;
  readonly conflictPolicy: "merge" | "overwrite" | "skip";
}

export interface PlatformAuxiliaryFilePlan {
  readonly relativePath: string;
  readonly action: "merge" | "skip";
  readonly preservesManagedBlocks: boolean;
  readonly content: string;
}

export interface PlatformContentContext {
  readonly entry: PlatformTemplateEntry;
  readonly templateContent: string;
  readonly action: "create" | "merge" | "overwrite";
  readonly existingContent?: string;
}

export interface PlatformStrategy {
  readonly id: AgentPlatform;
  readonly metadata: PlatformMetadata;
  readonly getTemplateEntries: () => readonly PlatformTemplateEntry[];
  readonly prepareContent: (
    context: PlatformContentContext,
  ) => PlatformPreparedContent;
  readonly mergeContent: (
    context: PlatformContentContext & { readonly existingContent: string },
  ) => PlatformPreparedContent;
  readonly inspectAuxiliaryFiles: (
    context: PlatformAuxiliaryContext,
  ) => readonly PlatformAuxiliaryFilePlan[];
}

export type PlatformInstallStrategyRegistry = ReadonlyMap<
  AgentPlatform,
  PlatformStrategy
>;
