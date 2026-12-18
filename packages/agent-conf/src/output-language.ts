import fs from "node:fs";
import path from "node:path";
import { parseJsonObject } from "./parsers/json.js";

export const SDD_LANGUAGE_CONFIG = "sdd.config.json";
export const SDD_OUTPUT_LANGUAGES = ["en", "es"] as const;
export type SddOutputLanguage = (typeof SDD_OUTPUT_LANGUAGES)[number];
export const DEFAULT_SDD_OUTPUT_LANGUAGE: SddOutputLanguage = "en";

type SddLanguageConfigResult =
  | {
      readonly ok: true;
      readonly data: Readonly<Record<string, unknown>>;
      readonly outputLanguage: SddOutputLanguage;
    }
  | {
      readonly ok: false;
      readonly error: { readonly message: string; readonly line?: number };
    };

export function isSddOutputLanguage(
  value: unknown,
): value is SddOutputLanguage {
  return SDD_OUTPUT_LANGUAGES.some((language) => language === value);
}

export function parseSddLanguageConfig(
  content: string,
): SddLanguageConfigResult {
  const parsed = parseJsonObject(content);
  if (!parsed.ok) return parsed;
  const outputLanguage = parsed.data.outputLanguage;
  if (!isSddOutputLanguage(outputLanguage)) {
    return {
      ok: false,
      error: { message: 'Expected "outputLanguage" to be "en" or "es".' },
    } as const;
  }
  return { ok: true, data: parsed.data, outputLanguage } as const;
}

export function readSddLanguageConfig(
  rootDir: string,
): SddLanguageConfigResult | undefined {
  const filePath = path.join(rootDir, SDD_LANGUAGE_CONFIG);
  try {
    if (!fs.lstatSync(filePath).isFile()) {
      return { ok: false, error: { message: "Expected a regular file." } };
    }
    return parseSddLanguageConfig(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return undefined;
    }
    return {
      ok: false,
      error: {
        message: error instanceof Error ? error.message : String(error),
      },
    };
  }
}
