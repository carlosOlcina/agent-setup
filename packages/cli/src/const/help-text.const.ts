import { AGENT_PLATFORMS } from "./agent-platforms.const.js";
import { CLI_BIN_NAMES } from "./cli-bin-names.const.js";
import { PACKAGE_NAME } from "./package-name.const.js";

const [PRIMARY_BIN, ALIAS_BIN] = CLI_BIN_NAMES;

export const HELP_TEXT = `Usage:
  ${PRIMARY_BIN} [init|add|validate] [target-dir] [options]
  ${ALIAS_BIN}    [init|add|validate] [target-dir] [options]
  npx ${PACKAGE_NAME} [init|add|validate] [target-dir] [options]

Package: ${PACKAGE_NAME} (binaries: ${CLI_BIN_NAMES.join(", ")})

Subcommands:
  init        Initialize SDD harness, resolve placeholders, and configure selected platforms (default)
  add         Add platforms while preserving existing configured adapter/core files unless --overwrite is set
  validate    Run read-only project-mode SDD harness validation

Options:
  --root <dir>        Target repository directory (default: current working directory)
  --platforms <csv>   Comma-separated platforms (${AGENT_PLATFORMS.join(",")})
  --yes, -y           Accept auto-detected defaults non-interactively
  --merge             Non-destructively merge SDD defaults into existing configs (default)
  --overwrite         Overwrite existing files (preserving <!-- BEGIN:... --> managed blocks)
  --skip-existing     Skip existing files and create only missing files
  --dry-run           Preview planned file operations without modifying disk
  --no-validate       Skip post-install validation (for init and add)
  --json              Emit structured JSON output
  --help, -h          Show this help message
  --version, -v       Show CLI version
`;
