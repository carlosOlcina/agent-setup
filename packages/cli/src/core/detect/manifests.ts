import path from "node:path";
import { DEFAULT_DESCRIPTION } from "../../const/index.js";
import type {
  PackageJsonManifest,
  PackageManagerKind,
  ProjectIdentity,
  ProjectStackKind,
} from "../../interfaces/index.js";
import { isExistingFile, readTextIfFile } from "../fs.util.js";

export function readPackageJson(
  rootDir: string,
): PackageJsonManifest | undefined {
  const raw = readTextIfFile(path.join(rootDir, "package.json"));
  if (raw === undefined) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
    ) {
      return parsed as PackageJsonManifest;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function extractTomlSectionValue(
  content: string,
  sectionNames: readonly string[],
  key: string,
): string | undefined {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  let activeSection = "";
  const sectionSet = new Set(sectionNames);
  const keyPattern = new RegExp(`^${key}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }
    const sectionMatch = /^\[([^\]]+)\]$/.exec(trimmed);
    if (sectionMatch?.[1] !== undefined) {
      activeSection = sectionMatch[1].trim();
      continue;
    }
    if (!sectionSet.has(activeSection)) {
      continue;
    }
    const valueMatch = keyPattern.exec(trimmed);
    const extracted = valueMatch?.[1] ?? valueMatch?.[2];
    if (extracted !== undefined && extracted.trim().length > 0) {
      return extracted.trim();
    }
  }
  return undefined;
}

function extractGoModuleName(content: string): string | undefined {
  const match = /^\s*module\s+([^\s]+)/m.exec(content);
  const modulePath = match?.[1]?.trim();
  if (modulePath === undefined || modulePath.length === 0) {
    return undefined;
  }
  const cleanPath = modulePath.replace(/\/+$/, "");
  const lastSegment = cleanPath.split("/").pop();
  return lastSegment !== undefined && lastSegment.length > 0
    ? lastSegment
    : undefined;
}

export function detectPackageManager(
  rootDir: string,
  pkg: PackageJsonManifest | undefined,
): PackageManagerKind {
  if (isExistingFile(path.join(rootDir, "pnpm-lock.yaml"))) {
    return "pnpm";
  }
  if (isExistingFile(path.join(rootDir, "yarn.lock"))) {
    return "yarn";
  }
  if (
    isExistingFile(path.join(rootDir, "bun.lock")) ||
    isExistingFile(path.join(rootDir, "bun.lockb"))
  ) {
    return "bun";
  }
  if (isExistingFile(path.join(rootDir, "package-lock.json"))) {
    return "npm";
  }

  if (typeof pkg?.packageManager === "string") {
    for (const pm of ["pnpm", "yarn", "bun", "npm"] as const) {
      if (pkg.packageManager.startsWith(pm)) {
        return pm;
      }
    }
  }

  return pkg !== undefined ? "npm" : "none";
}

export function hasDependency(
  pkg: PackageJsonManifest | undefined,
  name: string,
): boolean {
  if (pkg === undefined) {
    return false;
  }
  return (
    (pkg.dependencies !== undefined && name in pkg.dependencies) ||
    (pkg.devDependencies !== undefined && name in pkg.devDependencies)
  );
}

export function detectStack(
  rootDir: string,
  pkg: PackageJsonManifest | undefined,
  pyprojectContent: string | undefined,
  goModContent: string | undefined,
  cargoContent: string | undefined,
): ProjectStackKind {
  if (pkg !== undefined) {
    if (
      isExistingFile(path.join(rootDir, "tsconfig.json")) ||
      hasDependency(pkg, "typescript")
    ) {
      return "node-ts";
    }
    return "node-js";
  }
  if (
    pyprojectContent !== undefined ||
    isExistingFile(path.join(rootDir, "setup.py")) ||
    isExistingFile(path.join(rootDir, "requirements.txt"))
  ) {
    return "python";
  }
  if (goModContent !== undefined) {
    return "go";
  }
  if (cargoContent !== undefined) {
    return "rust";
  }
  return "generic";
}

export function detectProjectIdentity(
  resolvedRoot: string,
  pkg: PackageJsonManifest | undefined,
  pyprojectContent: string | undefined,
  goModContent: string | undefined,
  cargoContent: string | undefined,
): ProjectIdentity {
  let detectedName: string | undefined;
  let detectedDescription: string | undefined;

  if (pkg !== undefined) {
    if (typeof pkg.name === "string" && pkg.name.trim().length > 0) {
      detectedName = pkg.name.trim();
    }
    if (
      typeof pkg.description === "string" &&
      pkg.description.trim().length > 0
    ) {
      detectedDescription = pkg.description.trim();
    }
  } else if (pyprojectContent !== undefined) {
    detectedName = extractTomlSectionValue(
      pyprojectContent,
      ["project", "tool.poetry"],
      "name",
    );
    detectedDescription = extractTomlSectionValue(
      pyprojectContent,
      ["project", "tool.poetry"],
      "description",
    );
  } else if (cargoContent !== undefined) {
    detectedName = extractTomlSectionValue(cargoContent, ["package"], "name");
    detectedDescription = extractTomlSectionValue(
      cargoContent,
      ["package"],
      "description",
    );
  } else if (goModContent !== undefined) {
    detectedName = extractGoModuleName(goModContent);
  }

  return {
    projectName: detectedName ?? (path.basename(resolvedRoot) || "my-project"),
    projectDescription: detectedDescription ?? DEFAULT_DESCRIPTION,
  };
}
