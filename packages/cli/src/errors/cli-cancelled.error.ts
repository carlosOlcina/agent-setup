export class CliCancelledError extends Error {
  readonly exitCode = 1 as const;

  constructor(message = "Operation cancelled.") {
    super(message);
    this.name = "CliCancelledError";
  }
}
