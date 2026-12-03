import type { AgentPlatform } from "./platforms.interface.js";
import type { PromptAdapter } from "./tui.interface.js";

export type CliSubcommand = "init" | "add" | "validate";

export interface ParsedCliArgs {
  readonly subcommand: CliSubcommand;
  readonly help: boolean;
  readonly version: boolean;
  readonly json: boolean;
  readonly yes: boolean;
  readonly dryRun: boolean;
  readonly validate: boolean;
  readonly overwrite: boolean;
  readonly skipExisting: boolean;
  readonly merge: boolean;
  readonly rootDir: string;
  readonly platforms?: readonly AgentPlatform[];
}

export interface CliRuntimeDependencies {
  readonly cwd?: string;
  readonly isTTY?: boolean;
  readonly promptAdapter?: PromptAdapter;
  readonly color?: boolean;
}

export interface CliExecutionResult {
  readonly exitCode: 0 | 1 | 2;
  readonly stdout: string;
  readonly stderr: string;
}
