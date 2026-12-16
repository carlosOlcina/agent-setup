import {
  DEFAULT_SDD_OUTPUT_LANGUAGE,
  SDD_OUTPUT_LANGUAGES,
} from "@repo/agent-conf";
import { readSavedLanguage } from "../../core/output-language.js";
import type {
  PromptAdapter,
  SddOutputLanguage,
} from "../../interfaces/index.js";
import { unwrapPrompt } from "../clack-adapter.js";

const LANGUAGE_LABELS: Record<SddOutputLanguage, string> = {
  en: "English",
  es: "Español",
};

export async function selectOutputLanguage(
  prompts: PromptAdapter,
  rootDir: string,
  mode: "init" | "add",
): Promise<SddOutputLanguage> {
  const saved = readSavedLanguage(rootDir);
  if (mode === "add" && saved) return saved.outputLanguage;

  return unwrapPrompt(
    prompts,
    await prompts.select<SddOutputLanguage>({
      message: "SDD output language",
      initialValue: saved?.outputLanguage ?? DEFAULT_SDD_OUTPUT_LANGUAGE,
      options: SDD_OUTPUT_LANGUAGES.map((value) => ({
        value,
        label: LANGUAGE_LABELS[value],
      })),
    }),
  );
}
