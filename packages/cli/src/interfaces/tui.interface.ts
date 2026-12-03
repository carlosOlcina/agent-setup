import type { AdapterPlaceholderKey } from "./adapter.interface.js";
import type { ConflictPolicy } from "./harness.interface.js";
import type { AgentPlatform } from "./platforms.interface.js";

export interface PromptOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly hint?: string;
}

export interface PromptAdapter {
  intro(title: string): void;
  outro(message: string): void;
  cancel(message: string): void;
  note(message: string, title?: string): void;
  log: {
    info(message: string): void;
    warn(message: string): void;
    error(message: string): void;
    success(message: string): void;
  };
  spinner(): {
    start(message?: string): void;
    stop(message?: string, code?: number): void;
    message(message?: string): void;
  };
  text(options: {
    readonly message: string;
    readonly placeholder?: string;
    readonly defaultValue?: string;
    readonly initialValue?: string;
    readonly validate?: (
      value: string | undefined,
    ) => string | Error | undefined;
  }): Promise<string | symbol>;
  confirm(options: {
    readonly message: string;
    readonly initialValue?: boolean;
  }): Promise<boolean | symbol>;
  select<T extends string>(options: {
    readonly message: string;
    readonly initialValue?: T;
    readonly options: readonly PromptOption<T>[];
  }): Promise<T | symbol>;
  multiselect<T extends string>(options: {
    readonly message: string;
    readonly initialValues?: readonly T[];
    readonly required?: boolean;
    readonly options: readonly PromptOption<T>[];
  }): Promise<T[] | symbol>;
  isCancel(value: unknown): value is symbol;
}

export interface InteractiveRunOptions {
  readonly mode: "init" | "add";
  readonly initialRootDir: string;
  readonly preselectedPlatforms?: readonly AgentPlatform[];
  readonly conflictPolicyFlag?: Exclude<ConflictPolicy, "prompt">;
  readonly dryRun: boolean;
  readonly validate: boolean;
  readonly color: boolean;
  readonly promptAdapter?: PromptAdapter;
}

export interface AdapterPromptFieldDescriptor {
  readonly key: AdapterPlaceholderKey;
  readonly message: string;
  readonly label: string;
}
