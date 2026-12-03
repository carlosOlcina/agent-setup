import type {
  ConfigConflictItem,
  ConfigConflictKind,
  SddAgentName,
} from "../../interfaces/index.js";
import { hasSddAgentMarkers } from "./agent-collision.util.js";
import { isYamlRecord } from "./yaml-serialize.util.js";

export const DSH_REGISTRY_ID = "agent-preset-registry";
export const DSH_REGISTRY_PLUGIN = "@deepseek-ai/dsh-agent-preset-registry";
export const DSH_PRESET_PLUGIN = "@deepseek-ai/dsh-agent-preset";
const PERSONA_PLUGIN = "@deepseek-ai/dsh-persona";

const DSH_PRESET_MAP: Readonly<Record<string, SddAgentName>> = {
  leader: "leader",
  "spec-author": "spec_author",
  implementer: "implementer",
  reviewer: "reviewer",
  commiter: "commiter",
};

const DSH_WRAPPER_IDS: Readonly<Record<string, SddAgentName>> = {
  "preset-leader": "leader",
  "preset-spec-author": "spec_author",
  "preset-implementer": "implementer",
  "preset-reviewer": "reviewer",
  "preset-commiter": "commiter",
};

export function dshConflict(
  kind: ConfigConflictKind,
  filePath: string,
  keyOrSymbol: string,
  message: string,
  line?: number,
): ConfigConflictItem {
  return {
    kind,
    filePath,
    platform: "dsh",
    keyOrSymbol,
    ...(line !== undefined ? { line } : {}),
    message,
  };
}

export function validateAndMergeDshRegistry(
  filePath: string,
  existing: Readonly<Record<string, unknown>>,
  templateRegistry: Readonly<Record<string, unknown>>,
  conflicts: ConfigConflictItem[],
): Record<string, unknown> {
  if (
    Object.hasOwn(existing, "name") &&
    existing.name !== DSH_REGISTRY_PLUGIN
  ) {
    conflicts.push(
      dshConflict(
        "setting_conflict",
        filePath,
        DSH_REGISTRY_ID,
        `DSH entry "${DSH_REGISTRY_ID}" must use plugin "${DSH_REGISTRY_PLUGIN}".`,
      ),
    );
  }
  const existingConfig = existing.config;
  if (existingConfig !== undefined && !isYamlRecord(existingConfig)) {
    conflicts.push(
      dshConflict(
        "setting_conflict",
        filePath,
        `${DSH_REGISTRY_ID}.config`,
        `DSH entry "${DSH_REGISTRY_ID}" config must be a YAML mapping.`,
      ),
    );
    return { ...templateRegistry };
  }
  if (
    isYamlRecord(existingConfig) &&
    Object.hasOwn(existingConfig, "default") &&
    existingConfig.default !== "leader"
  ) {
    conflicts.push(
      dshConflict(
        "setting_conflict",
        filePath,
        `${DSH_REGISTRY_ID}.config.default`,
        `Existing DSH default preset "${String(existingConfig.default)}" conflicts with required "leader".`,
      ),
    );
  }
  return {
    ...templateRegistry,
    ...existing,
    id: DSH_REGISTRY_ID,
    name: DSH_REGISTRY_PLUGIN,
    config: { ...(existingConfig ?? {}), default: "leader" },
  };
}

export function resolveDshSddPresetEntry(
  filePath: string,
  rawItem: Readonly<Record<string, unknown>>,
  templatePresets: ReadonlyMap<string, Record<string, unknown>>,
  conflicts: ConfigConflictItem[],
): {
  readonly keep: Record<string, unknown> | undefined;
  readonly matchedId?: string;
} {
  const wrapperAgent =
    typeof rawItem.id === "string" ? DSH_WRAPPER_IDS[rawItem.id] : undefined;
  const config = isYamlRecord(rawItem.config) ? rawItem.config : undefined;
  const presetId = typeof config?.id === "string" ? config.id : undefined;
  const presetAgent =
    presetId !== undefined ? DSH_PRESET_MAP[presetId] : undefined;

  if (rawItem.name !== DSH_PRESET_PLUGIN) {
    if (wrapperAgent !== undefined) {
      conflicts.push(
        dshConflict(
          "agent_collision",
          filePath,
          String(rawItem.id),
          `Existing Cordis entry "${String(rawItem.id)}" collides with SDD preset.`,
        ),
      );
      return { keep: undefined };
    }
    return { keep: rawItem };
  }

  const collidingAgent = presetAgent ?? wrapperAgent;
  if (collidingAgent === undefined) {
    return { keep: rawItem };
  }

  const children = Array.isArray(rawItem.children)
    ? rawItem.children.filter(isYamlRecord)
    : [];
  const persona = children.find((child) => child.name === PERSONA_PLUGIN);
  const prefix =
    persona !== undefined &&
    isYamlRecord(persona.config) &&
    typeof persona.config.prefix === "string"
      ? persona.config.prefix
      : "";

  if (!hasSddAgentMarkers(collidingAgent, prefix)) {
    const symbol = presetId ?? String(rawItem.id);
    conflicts.push(
      dshConflict(
        "agent_collision",
        filePath,
        symbol,
        `Existing Cordis preset "${symbol}" collides with SDD preset and contains non-SDD content.`,
      ),
    );
    return { keep: undefined };
  }

  const canonicalId =
    Object.entries(DSH_PRESET_MAP).find(
      ([, agent]) => agent === collidingAgent,
    )?.[0] ?? presetId!;
  return {
    keep: templatePresets.get(canonicalId) ?? rawItem,
    matchedId: canonicalId,
  };
}
