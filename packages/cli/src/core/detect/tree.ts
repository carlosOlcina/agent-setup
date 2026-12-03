import fs from "node:fs";
import path from "node:path";
import {
  ADAPTER_FILES,
  AGENT_PLATFORMS,
  CORE_INVARIANT_FILES,
  PLATFORM_TEMPLATE_FILES,
} from "../../const/index.js";
import { isExistingDirectory, isExistingFile } from "../fs.util.js";

const IGNORED_TREE_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  ".next",
  ".turbo",
  "target",
  ".venv",
  "venv",
  "__pycache__",
  "coverage",
  ".cache",
]);

function readVisibleSubdirectories(
  dirPath: string,
  limit: number,
): readonly fs.Dirent[] {
  try {
    return fs
      .readdirSync(dirPath, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() &&
          !entry.name.startsWith(".") &&
          !IGNORED_TREE_DIRS.has(entry.name),
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, limit);
  } catch {
    return [];
  }
}

export function buildDirectoryTree(rootDir: string): string {
  if (!isExistingDirectory(rootDir)) {
    return "src/\ntests/";
  }

  const topDirs = readVisibleSubdirectories(rootDir, 12);
  if (topDirs.length === 0) {
    return "src/\ntests/";
  }

  const lines: string[] = [];
  for (const dir of topDirs) {
    lines.push(`${dir.name}/`);
    const childDirs = readVisibleSubdirectories(
      path.join(rootDir, dir.name),
      6,
    );
    childDirs.forEach((child, idx) => {
      const prefix = idx === childDirs.length - 1 ? "└── " : "├── ";
      lines.push(`${prefix}${child.name}/`);
    });
  }

  return lines.join("\n");
}

export function collectExistingHarnessFiles(
  rootDir: string,
): readonly string[] {
  if (!isExistingDirectory(rootDir)) {
    return [];
  }

  const candidates = new Set<string>([
    ...CORE_INVARIANT_FILES,
    ...ADAPTER_FILES,
    ".claude.json",
  ]);
  for (const platform of AGENT_PLATFORMS) {
    for (const file of PLATFORM_TEMPLATE_FILES[platform]) {
      candidates.add(file.projectRel);
    }
  }

  const existing: string[] = [];
  for (const relPath of candidates) {
    if (isExistingFile(path.join(rootDir, relPath))) {
      existing.push(relPath);
    }
  }

  return existing.sort();
}
