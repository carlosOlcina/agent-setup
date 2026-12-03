import path from "node:path";
import { AGENT_PLATFORMS } from "../const/index.js";
import { CliUsageError } from "../errors/index.js";
import type {
  AgentPlatform,
  CliSubcommand,
  ConflictPolicy,
  ParsedCliArgs,
} from "../interfaces/index.js";

const VALID_PLATFORM_SET = new Set<string>(AGENT_PLATFORMS);
type BooleanFlagName =
  | "help"
  | "version"
  | "json"
  | "yes"
  | "dryRun"
  | "merge"
  | "overwrite"
  | "skipExisting";

const BOOLEAN_FLAGS: Readonly<Record<string, BooleanFlagName>> = {
  "--help": "help",
  "-h": "help",
  "--version": "version",
  "-v": "version",
  "--json": "json",
  "--yes": "yes",
  "-y": "yes",
  "--dry-run": "dryRun",
  "--merge": "merge",
  "--overwrite": "overwrite",
  "--skip-existing": "skipExisting",
};

function readOptionArgument(
  argv: readonly string[],
  index: number,
  arg: string,
  flagName: string,
): { readonly value: string; readonly nextIndex: number } | undefined {
  if (arg === flagName) {
    const nextValue = argv[index + 1];
    if (nextValue === undefined || nextValue.startsWith("-")) {
      throw new CliUsageError(`Option "${flagName}" requires a value.`);
    }
    return { value: nextValue, nextIndex: index + 1 };
  }
  const prefix = `${flagName}=`;
  return arg.startsWith(prefix)
    ? { value: arg.slice(prefix.length), nextIndex: index }
    : undefined;
}

function validateCliOptions(
  parsed: ParsedCliArgs,
  hasRootFlag: boolean,
  hasPositionalDir: boolean,
): void {
  if (hasRootFlag && hasPositionalDir) {
    throw new CliUsageError(
      'Cannot specify both a positional target directory and "--root".',
    );
  }
  const conflictFlagCount =
    Number(parsed.merge) +
    Number(parsed.overwrite) +
    Number(parsed.skipExisting);
  if (conflictFlagCount > 1) {
    throw new CliUsageError(
      'Options "--merge", "--overwrite", and "--skip-existing" are mutually exclusive.',
    );
  }
  if (
    parsed.subcommand === "validate" &&
    (parsed.merge ||
      parsed.overwrite ||
      parsed.skipExisting ||
      parsed.dryRun ||
      !parsed.validate)
  ) {
    throw new CliUsageError(
      'Subcommand "validate" is read-only and does not accept "--merge", "--overwrite", "--skip-existing", "--dry-run", or "--no-validate".',
    );
  }
  if (
    parsed.subcommand === "add" &&
    parsed.yes &&
    parsed.platforms === undefined
  ) {
    throw new CliUsageError(
      'Subcommand "add" with "--yes" requires "--platforms <csv>".',
    );
  }
}

export function parsePlatformsValue(
  rawValue: string,
): readonly AgentPlatform[] {
  if (rawValue.trim().length === 0) {
    throw new CliUsageError(
      'Option "--platforms" requires a non-empty comma-separated list of platforms.',
    );
  }
  const deduplicated: AgentPlatform[] = [];
  const seen = new Set<string>();
  for (const segment of rawValue.split(",")) {
    const token = segment.trim();
    if (token.length === 0) {
      throw new CliUsageError(
        `Invalid empty platform segment in "--platforms=${rawValue}".`,
      );
    }
    if (!VALID_PLATFORM_SET.has(token)) {
      throw new CliUsageError(
        `Unknown platform "${token}" in "--platforms". Valid platforms: ${AGENT_PLATFORMS.join(", ")}.`,
      );
    }
    if (!seen.has(token)) {
      seen.add(token);
      deduplicated.push(token as AgentPlatform);
    }
  }
  return deduplicated;
}

export function parseCliArgs(
  argv: readonly string[],
  baseCwd: string,
): ParsedCliArgs {
  let subcommand: CliSubcommand = "init";
  let hasExplicitSubcommand = false;
  let positionalDir: string | undefined;
  let rootFlagDir: string | undefined;
  let platforms: readonly AgentPlatform[] | undefined;
  let validate = true;
  const flags: Record<BooleanFlagName, boolean> = {
    help: false,
    version: false,
    json: false,
    yes: false,
    dryRun: false,
    merge: false,
    overwrite: false,
    skipExisting: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === undefined) continue;
    const booleanKey = BOOLEAN_FLAGS[arg];
    if (booleanKey !== undefined) {
      flags[booleanKey] = true;
      continue;
    }
    if (arg === "--no-validate") {
      validate = false;
      continue;
    }

    const rootOpt = readOptionArgument(argv, index, arg, "--root");
    if (rootOpt !== undefined) {
      if (rootOpt.value.trim().length === 0) {
        throw new CliUsageError('Option "--root" requires a non-empty value.');
      }
      rootFlagDir = path.resolve(baseCwd, rootOpt.value);
      index = rootOpt.nextIndex;
      continue;
    }

    const platformsOpt = readOptionArgument(argv, index, arg, "--platforms");
    if (platformsOpt !== undefined) {
      platforms = parsePlatformsValue(platformsOpt.value);
      index = platformsOpt.nextIndex;
      continue;
    }

    if (arg.startsWith("-")) {
      throw new CliUsageError(
        `Unknown option "${arg}". Run with "--help" to view supported options.`,
      );
    }
    const isCmd = arg === "init" || arg === "add" || arg === "validate";
    if (!hasExplicitSubcommand && positionalDir === undefined && isCmd) {
      subcommand = arg;
      hasExplicitSubcommand = true;
    } else if (positionalDir === undefined) {
      positionalDir = path.resolve(baseCwd, arg);
    } else {
      throw new CliUsageError(
        `Unexpected positional argument "${arg}". Run with "--help" to view usage.`,
      );
    }
  }

  const parsed: ParsedCliArgs = {
    subcommand,
    ...flags,
    validate,
    rootDir: rootFlagDir ?? positionalDir ?? baseCwd,
    platforms,
  };
  if (!flags.help && !flags.version) {
    validateCliOptions(
      parsed,
      rootFlagDir !== undefined,
      positionalDir !== undefined,
    );
  }
  return parsed;
}

export function resolveConflictFlag(
  merge: boolean,
  overwrite: boolean,
  skipExisting: boolean,
): Exclude<ConflictPolicy, "prompt"> | undefined {
  if (merge) return "merge";
  if (overwrite) return "overwrite";
  return skipExisting ? "skip" : undefined;
}
