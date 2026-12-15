import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import type { PromptAdapter, PromptOption } from "@carlos-olcina/ia";

export const CLI_PACKAGE_ROOT = path.resolve(
  fileURLToPath(new URL("..", import.meta.url)),
);
export const REPO_ROOT = path.resolve(CLI_PACKAGE_ROOT, "../..");
export const AGENT_CONF_ROOT = path.join(REPO_ROOT, "packages/agent-conf");

export function createTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function removeTempDir(dirPath: string): void {
  fs.rmSync(dirPath, { recursive: true, force: true });
}

export function writeFixtureFile(
  rootDir: string,
  relativePath: string,
  content: string,
): void {
  const fullPath = path.join(rootDir, relativePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
}

export function readFixtureFile(rootDir: string, relativePath: string): string {
  return fs.readFileSync(path.join(rootDir, relativePath), "utf8");
}

export function snapshotDirectoryTree(rootDir: string): Map<string, string> {
  const snapshot = new Map<string, string>();
  if (!fs.existsSync(rootDir)) {
    return snapshot;
  }

  function walk(currentRel: string): void {
    const abs =
      currentRel.length === 0 ? rootDir : path.join(rootDir, currentRel);
    const entries = fs
      .readdirSync(abs, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const nextRel =
        currentRel.length === 0 ? entry.name : `${currentRel}/${entry.name}`;
      if (entry.isDirectory()) {
        snapshot.set(`${nextRel}/`, "<DIR>");
        walk(nextRel);
      } else if (entry.isFile()) {
        snapshot.set(
          nextRel,
          fs.readFileSync(path.join(rootDir, nextRel), "utf8"),
        );
      }
    }
  }

  walk("");
  return snapshot;
}

export const CANCEL_TOKEN: symbol = Symbol("clack:cancel");

export interface ScriptedPromptStepLog {
  readonly intros: string[];
  readonly outros: string[];
  readonly cancels: string[];
  readonly notes: { readonly message: string; readonly title?: string }[];
  readonly logs: {
    readonly level: "info" | "warn" | "error" | "success";
    readonly message: string;
  }[];
  readonly spinnerMessages: string[];
  readonly textPrompts: {
    readonly message: string;
    readonly initialValue?: string;
    readonly validateError?: string | Error;
  }[];
  readonly confirmPrompts: string[];
  readonly selectPrompts: {
    readonly message: string;
    readonly initialValue?: string;
    readonly options: readonly PromptOption<string>[];
  }[];
  readonly multiselectPrompts: {
    readonly message: string;
    readonly initialValues?: readonly string[];
    readonly options: readonly PromptOption<string>[];
  }[];
}

export interface ScriptedPromptAnswers {
  readonly textAnswers?: readonly (string | symbol)[];
  readonly confirmAnswers?: readonly (boolean | symbol)[];
  readonly selectAnswers?: readonly (string | symbol)[];
  readonly multiselectAnswers?: readonly (readonly string[] | symbol)[];
  readonly probeInvalidText?: Readonly<Record<string, string>>;
}

export function createScriptedPromptAdapter(answers: ScriptedPromptAnswers): {
  readonly adapter: PromptAdapter;
  readonly recorded: ScriptedPromptStepLog;
} {
  let textIndex = 0;
  let confirmIndex = 0;
  let selectIndex = 0;
  let multiselectIndex = 0;

  const recorded: ScriptedPromptStepLog = {
    intros: [],
    outros: [],
    cancels: [],
    notes: [],
    logs: [],
    spinnerMessages: [],
    textPrompts: [],
    confirmPrompts: [],
    selectPrompts: [],
    multiselectPrompts: [],
  };

  const adapter: PromptAdapter = {
    intro(title: string): void {
      recorded.intros.push(title);
    },
    outro(message: string): void {
      recorded.outros.push(message);
    },
    cancel(message: string): void {
      recorded.cancels.push(message);
    },
    note(message: string, title?: string): void {
      recorded.notes.push({ message, title });
    },
    log: {
      info(message: string): void {
        recorded.logs.push({ level: "info", message });
      },
      warn(message: string): void {
        recorded.logs.push({ level: "warn", message });
      },
      error(message: string): void {
        recorded.logs.push({ level: "error", message });
      },
      success(message: string): void {
        recorded.logs.push({ level: "success", message });
      },
    },
    spinner() {
      return {
        start(message?: string): void {
          if (message !== undefined) {
            recorded.spinnerMessages.push(`start:${message}`);
          }
        },
        stop(message?: string): void {
          if (message !== undefined) {
            recorded.spinnerMessages.push(`stop:${message}`);
          }
        },
        message(message?: string): void {
          if (message !== undefined) {
            recorded.spinnerMessages.push(`message:${message}`);
          }
        },
      };
    },
    async text(options): Promise<string | symbol> {
      let validateError: string | Error | undefined;
      const probeValue = answers.probeInvalidText?.[options.message];
      if (probeValue !== undefined && options.validate !== undefined) {
        validateError = options.validate(probeValue);
      }

      recorded.textPrompts.push({
        message: options.message,
        initialValue: options.initialValue,
        validateError,
      });

      const next = answers.textAnswers?.[textIndex];
      textIndex += 1;
      if (next === undefined) {
        return options.defaultValue ?? options.initialValue ?? "";
      }
      if (typeof next === "string" && options.validate !== undefined) {
        const result = options.validate(next);
        if (result !== undefined) {
          throw new Error(
            `Scripted invalid text "${next}" for "${options.message}": ${String(result)}`,
          );
        }
      }
      return next;
    },
    async confirm(options): Promise<boolean | symbol> {
      recorded.confirmPrompts.push(options.message);
      const next = answers.confirmAnswers?.[confirmIndex];
      confirmIndex += 1;
      if (next === undefined) {
        return options.initialValue ?? false;
      }
      return next;
    },
    async select<T extends string>(options: {
      readonly message: string;
      readonly initialValue?: T;
      readonly options: readonly PromptOption<T>[];
    }): Promise<T | symbol> {
      recorded.selectPrompts.push({
        message: options.message,
        initialValue: options.initialValue,
        options: options.options,
      });
      const next = answers.selectAnswers?.[selectIndex];
      selectIndex += 1;
      if (next === undefined) {
        return options.initialValue ?? (options.options[0]?.value as T);
      }
      if (typeof next === "symbol") {
        return next;
      }
      return next as T;
    },
    async multiselect<T extends string>(options: {
      readonly message: string;
      readonly initialValues?: readonly T[];
      readonly required?: boolean;
      readonly options: readonly PromptOption<T>[];
    }): Promise<T[] | symbol> {
      recorded.multiselectPrompts.push({
        message: options.message,
        initialValues: options.initialValues,
        options: options.options,
      });
      const next = answers.multiselectAnswers?.[multiselectIndex];
      multiselectIndex += 1;
      if (next === undefined) {
        return options.initialValues ? [...options.initialValues] : [];
      }
      if (typeof next === "symbol") {
        return next;
      }
      return [...next] as T[];
    },
    isCancel(value: unknown): value is symbol {
      return typeof value === "symbol" && value === CANCEL_TOKEN;
    },
  };

  return { adapter, recorded };
}
