import { VERIFICATION_PENDING_MARKERS } from "../../const/index.js";

export function validateVerificationCommand(
  value: string | undefined,
  label = "Verification command",
): string | undefined {
  if (value === undefined) {
    return `${label} must not be empty.`;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return `${label} must not be empty.`;
  }

  if (trimmed.includes("`")) {
    return `${label} must not contain backtick characters (\`).`;
  }

  if (/[\r\n]/.test(trimmed)) {
    return `${label} must be a single-line command.`;
  }

  for (const pattern of VERIFICATION_PENDING_MARKERS) {
    if (pattern.test(trimmed)) {
      return `${label} cannot use pending marker "${trimmed}".`;
    }
  }

  return undefined;
}

export function validateNonEmptyText(
  value: string | undefined,
  label = "Value",
): string | undefined {
  if (value === undefined || value.trim().length === 0) {
    return `${label} must not be empty.`;
  }
  return undefined;
}
