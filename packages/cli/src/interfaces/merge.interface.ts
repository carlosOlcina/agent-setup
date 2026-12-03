import type {
  AgentPlatform,
  PlatformAuxiliaryContext,
  PlatformAuxiliaryFilePlan,
  PlatformPreparedContent,
} from "./platforms.interface.js";

export type {
  PlatformAuxiliaryContext,
  PlatformAuxiliaryFilePlan,
  PlatformPreparedContent,
};

export type ConfigConflictKind =
  "agent_collision" | "malformed_config" | "setting_conflict";

export interface ConfigConflictItem {
  readonly kind: ConfigConflictKind;
  readonly filePath: string;
  readonly platform?: AgentPlatform;
  readonly keyOrSymbol?: string;
  readonly line?: number;
  readonly message: string;
}

export interface StructuredParseError {
  readonly message: string;
  readonly line: number;
}

export type StructuredParseResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: StructuredParseError };
