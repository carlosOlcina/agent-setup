#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseCliArgs, resolveConflictFlag } from "./cli/args.js";
import {
  executeInteractiveCommand,
  executeNonInteractiveCommand,
  executeValidateCommand,
} from "./cli/commands.js";
import { HELP_TEXT, PACKAGE_NAME, PACKAGE_VERSION } from "./const/index.js";
import {
  CliCancelledError,
  CliUsageError,
  ConfigConflictError,
} from "./errors/index.js";
import type {
  CliExecutionResult,
  CliRuntimeDependencies,
  ParsedCliArgs,
} from "./interfaces/index.js";

export async function runCli(
  argv: readonly string[],
  deps?: CliRuntimeDependencies,
): Promise<CliExecutionResult> {
  const baseCwd = path.resolve(deps?.cwd ?? process.cwd());

  let parsed: ParsedCliArgs;
  try {
    parsed = parseCliArgs(argv, baseCwd);
  } catch (error) {
    if (error instanceof CliUsageError) {
      return {
        exitCode: 2,
        stdout: "",
        stderr: `Usage error: ${error.message}\n\n${HELP_TEXT}`,
      };
    }
    const detail = error instanceof Error ? error.message : String(error);
    return {
      exitCode: 2,
      stdout: "",
      stderr: `Usage error: ${detail}\n`,
    };
  }

  if (parsed.help) {
    return { exitCode: 0, stdout: HELP_TEXT, stderr: "" };
  }
  if (parsed.version) {
    return {
      exitCode: 0,
      stdout: `${PACKAGE_NAME} v${PACKAGE_VERSION} (provisional)\n`,
      stderr: "",
    };
  }

  const useColor =
    deps?.color ?? (!parsed.json && Boolean(process.stdout.isTTY));

  try {
    if (parsed.subcommand === "validate") {
      return executeValidateCommand(parsed, useColor);
    }

    const isTTY =
      deps?.isTTY ?? Boolean(process.stdin.isTTY && process.stdout.isTTY);
    if (!parsed.yes && !isTTY) {
      throw new CliUsageError(
        `Interactive "${parsed.subcommand}" requires a TTY terminal or "--yes" for non-interactive mode.`,
      );
    }
    if (!parsed.yes && parsed.json) {
      throw new CliUsageError(
        `Option "--json" with "${parsed.subcommand}" requires "--yes" for deterministic non-interactive output.`,
      );
    }

    const conflictFlag = resolveConflictFlag(
      parsed.merge,
      parsed.overwrite,
      parsed.skipExisting,
    );

    if (parsed.yes) {
      return await executeNonInteractiveCommand(parsed, conflictFlag, useColor);
    }
    return await executeInteractiveCommand(
      parsed,
      conflictFlag,
      useColor,
      deps,
    );
  } catch (error) {
    if (error instanceof CliCancelledError) {
      return { exitCode: 1, stdout: "", stderr: "" };
    }
    if (error instanceof ConfigConflictError) {
      return {
        exitCode: error.exitCode,
        stdout: "",
        stderr: `${error.message}\n`,
      };
    }
    if (error instanceof CliUsageError) {
      return {
        exitCode: 2,
        stdout: "",
        stderr: `Usage error: ${error.message}\n\n${HELP_TEXT}`,
      };
    }
    const detail = error instanceof Error ? error.message : String(error);
    return { exitCode: 1, stdout: "", stderr: `Error: ${detail}\n` };
  }
}

function isDirectExecution(): boolean {
  const entryPath = process.argv[1];
  if (entryPath === undefined || entryPath.length === 0) {
    return false;
  }

  try {
    const currentFile = fs.realpathSync(fileURLToPath(import.meta.url));
    const invokedFile = fs.realpathSync(path.resolve(entryPath));
    return currentFile === invokedFile;
  } catch {
    return path.resolve(entryPath) === fileURLToPath(import.meta.url);
  }
}

if (isDirectExecution()) {
  runCli(process.argv.slice(2), { cwd: process.cwd() })
    .then((outcome) => {
      if (outcome.stdout.length > 0) {
        process.stdout.write(outcome.stdout);
      }
      if (outcome.stderr.length > 0) {
        process.stderr.write(outcome.stderr);
      }
      process.exitCode = outcome.exitCode;
    })
    .catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${detail}\n`);
      process.exitCode = 1;
    });
}
