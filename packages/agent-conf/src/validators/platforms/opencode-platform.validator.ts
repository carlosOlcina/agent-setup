import {
  LEADER_SPECIALIST_AGENTS,
  OPENCODE_DEPRECATED_V1_KEYS,
  SDD_AGENTS,
} from "../../constants.js";
import {
  parseYamlFrontmatter,
  type FrontmatterObject,
} from "../../parsers/frontmatter.js";
import { parseJsonObject } from "../../parsers/json.js";
import type { SddAgentName } from "../../types.js";
import {
  readProjectFile,
  scanNonEnglishContent,
  type ValidationContext,
} from "../structure.validator.js";
import {
  buildAgentSignature,
  isFrontmatterObjectArray,
  isNonEmptyString,
  platformBaseDir,
  scanForbiddenReferences,
  validateDirectoryMembership,
  type ParsedAgentSignature,
} from "./shared.js";

interface NormalizedPermissionRule {
  readonly action: string;
  readonly resource: string;
  readonly effect: "allow" | "deny" | "ask";
}

function validateOpenCodeConfig(ctx: ValidationContext, baseDir: string): void {
  const configPath = `${baseDir}/opencode.json`;
  const file = readProjectFile(ctx, configPath);
  if (!file.exists) {
    return;
  }

  scanForbiddenReferences(ctx, configPath, file.content, false);
  scanNonEnglishContent(ctx, configPath, file.content, {
    ignoreFences: false,
  });

  const parsed = parseJsonObject(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid JSON in OpenCode config: ${parsed.error.message}`,
      filePath: configPath,
      line: parsed.error.line,
    });
    return;
  }

  if (!isNonEmptyString(parsed.data.$schema)) {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `OpenCode config "${configPath}" must define a non-empty "$schema".`,
      filePath: configPath,
    });
  }

  if (parsed.data.default_agent !== "leader") {
    ctx.issues.push({
      code: "AGENT_DEFAULT_MISCONFIGURED",
      severity: "error",
      message: `OpenCode config "${configPath}" must set "default_agent": "leader".`,
      filePath: configPath,
    });
  }
}

function parsePermissionRules(
  ctx: ValidationContext,
  relativePath: string,
  agent: SddAgentName,
  rawList: readonly FrontmatterObject[],
): readonly NormalizedPermissionRule[] | null {
  const rules: NormalizedPermissionRule[] = [];
  let valid = true;

  for (const item of rawList) {
    const action = item.action;
    const resource = item.resource;
    const effect = item.effect;

    if (
      !isNonEmptyString(action) ||
      !isNonEmptyString(resource) ||
      (effect !== "allow" && effect !== "deny" && effect !== "ask")
    ) {
      valid = false;
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `OpenCode V2 agent "${agent}" permission entry must define non-empty "action", "resource", and "effect" ("allow" | "deny" | "ask").`,
        filePath: relativePath,
      });
      continue;
    }

    rules.push({ action, resource, effect });
  }

  return valid ? rules : null;
}

function isActionFullyDenied(
  rules: readonly NormalizedPermissionRule[],
  action: string,
): boolean {
  let wildcardDenyIndex = -1;
  for (let index = 0; index < rules.length; index += 1) {
    const rule = rules[index];
    if (rule?.action !== action) {
      continue;
    }
    if (rule.effect !== "deny") {
      return false;
    }
    if (rule.resource === "*") {
      wildcardDenyIndex = index;
    }
  }
  return wildcardDenyIndex !== -1;
}

function validateScopedEditPermissions(
  ctx: ValidationContext,
  relativePath: string,
  agent: "reviewer" | "commiter",
  rules: readonly NormalizedPermissionRule[],
  allowedGlob: string,
): void {
  const editRules = rules.filter((rule) => rule.action === "edit");
  const denyIndex = editRules.findIndex(
    (rule) => rule.resource === "*" && rule.effect === "deny",
  );
  if (denyIndex === -1) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `OpenCode V2 "${agent}" must deny wildcard edit ("action: edit, resource: *, effect: deny").`,
      filePath: relativePath,
    });
    return;
  }

  for (let index = 0; index < editRules.length; index += 1) {
    const rule = editRules[index];
    if (rule === undefined || rule.effect === "deny") {
      continue;
    }
    if (index < denyIndex || rule.resource !== allowedGlob) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `OpenCode V2 "${agent}" may only allow edit on "${allowedGlob}" after wildcard deny (found "${rule.resource}").`,
        filePath: relativePath,
      });
      return;
    }
  }
}

function validateOpenCodeRolePermissions(
  ctx: ValidationContext,
  relativePath: string,
  agent: SddAgentName,
  rules: readonly NormalizedPermissionRule[],
): void {
  if (!isActionFullyDenied(rules, "skill")) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `OpenCode V2 "${agent}" must deny all "skill" actions ("resource: *, effect: deny").`,
      filePath: relativePath,
    });
  }

  if (agent === "leader") {
    const subagentRules = rules.filter((rule) => rule.action === "subagent");
    const wildcardDenyIndex = subagentRules.findIndex(
      (rule) => rule.resource === "*" && rule.effect === "deny",
    );
    if (wildcardDenyIndex === -1) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `OpenCode V2 "leader" must deny wildcard "subagent" before allowing the four SDD specialists.`,
        filePath: relativePath,
      });
      return;
    }

    const allowedResources: string[] = [];
    let invalidSubagentRule = false;
    for (let index = 0; index < subagentRules.length; index += 1) {
      const rule = subagentRules[index];
      if (rule === undefined) {
        continue;
      }
      if (index === wildcardDenyIndex) {
        continue;
      }
      if (rule.effect === "allow" && index > wildcardDenyIndex) {
        allowedResources.push(rule.resource);
      } else if (rule.effect !== "deny") {
        invalidSubagentRule = true;
      }
    }

    const expectedSet = new Set<string>(LEADER_SPECIALIST_AGENTS);
    const allowedSet = new Set<string>(allowedResources);
    const exactMatch =
      !invalidSubagentRule &&
      allowedResources.length === expectedSet.size &&
      allowedSet.size === expectedSet.size &&
      [...expectedSet].every((specialist) => allowedSet.has(specialist));

    if (!exactMatch) {
      ctx.issues.push({
        code: "AGENT_ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `OpenCode V2 "leader" must allow subagent delegation exclusively to (${LEADER_SPECIALIST_AGENTS.join(", ")}).`,
        filePath: relativePath,
      });
    }
    return;
  }

  if (!isActionFullyDenied(rules, "subagent")) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `OpenCode V2 "${agent}" must deny all "subagent" delegation.`,
      filePath: relativePath,
    });
  }

  if (agent === "spec_author" && !isActionFullyDenied(rules, "shell")) {
    ctx.issues.push({
      code: "AGENT_ROLE_TOOL_VIOLATION",
      severity: "error",
      message: `OpenCode V2 "spec_author" must deny all "shell" execution.`,
      filePath: relativePath,
    });
  }

  if (agent === "reviewer") {
    validateScopedEditPermissions(
      ctx,
      relativePath,
      "reviewer",
      rules,
      "progress/review_*.md",
    );
  }

  if (agent === "commiter") {
    validateScopedEditPermissions(
      ctx,
      relativePath,
      "commiter",
      rules,
      "progress/pr_*.md",
    );
  }
}

function validateOpenCodeAgentFile(
  ctx: ValidationContext,
  agentsDir: string,
  agent: SddAgentName,
): ParsedAgentSignature | null {
  const relativePath = `${agentsDir}/${agent}.md`;
  const file = readProjectFile(ctx, relativePath);
  if (!file.exists) {
    return null;
  }

  scanForbiddenReferences(ctx, relativePath, file.content, false);
  scanNonEnglishContent(ctx, relativePath, file.content, {
    ignoreFences: true,
  });

  const parsed = parseYamlFrontmatter(file.content);
  if (!parsed.ok) {
    ctx.issues.push({
      code: "AGENT_INVALID_SYNTAX",
      severity: "error",
      message: `Invalid YAML frontmatter in OpenCode V2 agent: ${parsed.error.message}`,
      filePath: relativePath,
      line: parsed.error.line,
    });
    return null;
  }

  const { data, body } = parsed;

  for (const deprecatedKey of OPENCODE_DEPRECATED_V1_KEYS) {
    if (Object.prototype.hasOwnProperty.call(data, deprecatedKey)) {
      ctx.issues.push({
        code: "AGENT_INVALID_CONTRACT",
        severity: "error",
        message: `Deprecated OpenCode V1 frontmatter key "${deprecatedKey}" is forbidden; use OpenCode V2 schema.`,
        filePath: relativePath,
      });
    }
  }

  if (!isNonEmptyString(data.description)) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `OpenCode V2 agent "${agent}" must define a non-empty "description".`,
      filePath: relativePath,
    });
  }

  const expectedMode = agent === "leader" ? "primary" : "subagent";
  if (data.mode !== expectedMode) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `OpenCode V2 agent "${agent}" must set "mode: ${expectedMode}".`,
      filePath: relativePath,
    });
  }

  if (
    !isFrontmatterObjectArray(data.permissions) ||
    data.permissions.length === 0
  ) {
    ctx.issues.push({
      code: "AGENT_INVALID_CONTRACT",
      severity: "error",
      message: `OpenCode V2 agent "${agent}" must define a non-empty V2 "permissions" object list.`,
      filePath: relativePath,
    });
  } else {
    const rules = parsePermissionRules(
      ctx,
      relativePath,
      agent,
      data.permissions,
    );
    if (rules !== null) {
      validateOpenCodeRolePermissions(ctx, relativePath, agent, rules);
    }
  }

  return buildAgentSignature(ctx, "opencode", agent, relativePath, body);
}

export function validateOpenCodePlatform(
  ctx: ValidationContext,
): readonly ParsedAgentSignature[] {
  const baseDir = platformBaseDir(ctx, "opencode");
  const agentsDir = `${baseDir}/agents`;

  validateOpenCodeConfig(ctx, baseDir);
  validateDirectoryMembership(
    ctx,
    agentsDir,
    SDD_AGENTS.map((agent) => `${agent}.md`),
  );

  const signatures: ParsedAgentSignature[] = [];
  for (const agent of SDD_AGENTS) {
    const signature = validateOpenCodeAgentFile(ctx, agentsDir, agent);
    if (signature !== null) {
      signatures.push(signature);
    }
  }
  return signatures;
}
