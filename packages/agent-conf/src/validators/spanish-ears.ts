const SPANISH_PATTERNS: readonly RegExp[] = [
  /^El sistema (?:NO )?DEBERÁ(?=\s+\S)/u,
  /^CUANDO\b.+,\s*el sistema (?:NO )?DEBERÁ(?=\s+\S)/u,
  /^MIENTRAS\b.+,\s*el sistema (?:NO )?DEBERÁ(?=\s+\S)/u,
  /^DONDE\b.+,\s*el sistema (?:NO )?DEBERÁ(?=\s+\S)/u,
  /^SI\b.+?,?\s+ENTONCES el sistema (?:NO )?DEBERÁ(?=\s+\S)/u,
];

export function getSpanishEarsErrors(requirement: string): readonly string[] {
  const errors: string[] = [];
  if (!SPANISH_PATTERNS.some((pattern) => pattern.test(requirement))) {
    errors.push("does not match any of the 5 strict Spanish EARS patterns.");
  }
  const clauses = requirement.match(
    /(?<![\p{L}\p{N}_])(?:deberá|shall)(?![\p{L}\p{N}_])/giu,
  );
  if (clauses?.length !== 1 || clauses[0] !== "DEBERÁ") {
    errors.push(
      'must contain exactly one uppercase normative "DEBERÁ" clause.',
    );
  }
  const weakVerb =
    /(?<![\p{L}\p{N}_])(?:puede|pueden|podrá|podrán|podría|podrían|debería|deberían|debe|deben|soporta|soportan)(?![\p{L}\p{N}_])/iu.exec(
      requirement,
    );
  if (weakVerb) errors.push(`uses forbidden ambiguous verb "${weakVerb[0]}".`);
  return errors;
}
