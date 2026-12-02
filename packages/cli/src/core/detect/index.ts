import path from "node:path";
import type {
  AgentPlatform,
  ManagedBlock,
  ProjectDetectionResult,
} from "../../interfaces/index.js";
import { detectInstalledPlatforms } from "../../validator/bridge.js";
import { isExistingDirectory, readTextIfFile } from "../fs.util.js";
import { extractManagedBlocks } from "../managed-blocks.js";
import { detectCommands } from "./commands.js";
import {
  detectPackageManager,
  detectProjectIdentity,
  detectStack,
  readPackageJson,
} from "./manifests.js";
import { buildDirectoryTree, collectExistingHarnessFiles } from "./tree.js";

export function detectProjectContext(rootDir: string): ProjectDetectionResult {
  if (typeof rootDir !== "string" || rootDir.trim().length === 0) {
    throw new TypeError('Parameter "rootDir" must be a non-empty string.');
  }

  const resolvedRoot = path.resolve(rootDir);
  const pkg = readPackageJson(resolvedRoot);
  const pyprojectContent = readTextIfFile(
    path.join(resolvedRoot, "pyproject.toml"),
  );
  const goModContent = readTextIfFile(path.join(resolvedRoot, "go.mod"));
  const cargoContent = readTextIfFile(path.join(resolvedRoot, "Cargo.toml"));

  const packageManager = detectPackageManager(resolvedRoot, pkg);
  const stack = detectStack(
    resolvedRoot,
    pkg,
    pyprojectContent,
    goModContent,
    cargoContent,
  );
  const identity = detectProjectIdentity(
    resolvedRoot,
    pkg,
    pyprojectContent,
    goModContent,
    cargoContent,
  );

  const existingPlatforms: readonly AgentPlatform[] = isExistingDirectory(
    resolvedRoot,
  )
    ? detectInstalledPlatforms(resolvedRoot)
    : [];

  const existingFiles = collectExistingHarnessFiles(resolvedRoot);
  const agentsMdContent = readTextIfFile(path.join(resolvedRoot, "AGENTS.md"));
  const agentsManagedBlocks: readonly ManagedBlock[] =
    agentsMdContent !== undefined ? extractManagedBlocks(agentsMdContent) : [];

  return {
    rootDir: resolvedRoot,
    stack,
    packageManager,
    projectName: identity.projectName,
    projectDescription: identity.projectDescription,
    directoryTree: buildDirectoryTree(resolvedRoot),
    existingPlatforms,
    existingFiles,
    agentsManagedBlocks,
    suggestedCommands: detectCommands(
      stack,
      packageManager,
      pkg,
      pyprojectContent,
    ),
  };
}
