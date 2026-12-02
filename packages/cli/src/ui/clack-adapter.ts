import * as clack from "@clack/prompts";
import { CliCancelledError } from "../errors/index.js";
import type { PromptAdapter, PromptOption } from "../interfaces/index.js";

export function createClackPromptAdapter(): PromptAdapter {
  return {
    intro(title: string): void {
      clack.intro(title);
    },
    outro(message: string): void {
      clack.outro(message);
    },
    cancel(message: string): void {
      clack.cancel(message);
    },
    note(message: string, title?: string): void {
      clack.note(message, title);
    },
    log: {
      info(message: string): void {
        clack.log.info(message);
      },
      warn(message: string): void {
        clack.log.warn(message);
      },
      error(message: string): void {
        clack.log.error(message);
      },
      success(message: string): void {
        clack.log.success(message);
      },
    },
    spinner() {
      return clack.spinner();
    },
    text(options) {
      return clack.text({
        message: options.message,
        placeholder: options.placeholder,
        defaultValue: options.defaultValue,
        initialValue: options.initialValue,
        validate: options.validate,
      });
    },
    confirm(options) {
      return clack.confirm({
        message: options.message,
        initialValue: options.initialValue,
      });
    },
    async select<T extends string>(options: {
      readonly message: string;
      readonly initialValue?: T;
      readonly options: readonly PromptOption<T>[];
    }): Promise<T | symbol> {
      const selected = await clack.select<string>({
        message: options.message,
        initialValue: options.initialValue,
        options: options.options.map((item) => ({
          value: item.value,
          label: item.label,
          ...(item.hint !== undefined ? { hint: item.hint } : {}),
        })),
      });
      if (clack.isCancel(selected)) {
        return selected;
      }
      return selected as T;
    },
    async multiselect<T extends string>(options: {
      readonly message: string;
      readonly initialValues?: readonly T[];
      readonly required?: boolean;
      readonly options: readonly PromptOption<T>[];
    }): Promise<T[] | symbol> {
      const selected = await clack.multiselect<string>({
        message: options.message,
        initialValues:
          options.initialValues !== undefined
            ? [...options.initialValues]
            : undefined,
        required: options.required,
        options: options.options.map((item) => ({
          value: item.value,
          label: item.label,
          ...(item.hint !== undefined ? { hint: item.hint } : {}),
        })),
      });
      if (clack.isCancel(selected)) {
        return selected;
      }
      return selected as T[];
    },
    isCancel(value: unknown): value is symbol {
      return clack.isCancel(value);
    },
  };
}

export function unwrapPrompt<T>(adapter: PromptAdapter, value: T | symbol): T {
  if (adapter.isCancel(value)) {
    adapter.cancel("Operation cancelled. No changes were written.");
    throw new CliCancelledError("Operation cancelled.");
  }
  return value;
}
