import fs from "node:fs";
import { URL } from "node:url";

function readPackageVersion(): string {
  try {
    const raw = fs.readFileSync(
      new URL("../../package.json", import.meta.url),
      "utf8",
    );
    const parsed = JSON.parse(raw) as { version?: unknown };
    if (typeof parsed.version === "string" && parsed.version.length > 0) {
      return parsed.version;
    }
  } catch {
    // Fallback if package metadata cannot be read from disk.
  }
  return "0.1.0";
}

export const PACKAGE_VERSION: string = readPackageVersion();
