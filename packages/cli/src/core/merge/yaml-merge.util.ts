import { ConfigConflictError } from "../../errors/index.js";
import type {
  ConfigConflictItem,
  PlatformPreparedContent,
} from "../../interfaces/index.js";
import { parseYamlDocument } from "../../validator/parsers.js";
import {
  DSH_PRESET_PLUGIN,
  DSH_REGISTRY_ID,
  DSH_REGISTRY_PLUGIN,
  dshConflict,
  resolveDshSddPresetEntry,
  validateAndMergeDshRegistry,
} from "./dsh-cordis-rules.util.js";
import { isYamlRecord, serializeYamlMapping } from "./yaml-serialize.util.js";

function validateAndCollectDshEntries(
  filePath: string,
  existingInsert: readonly unknown[],
  templateInsert: readonly Record<string, unknown>[],
  conflicts: ConfigConflictItem[],
): Record<string, unknown>[] {
  const templateRegistry =
    templateInsert.find(
      (item) =>
        item.id === DSH_REGISTRY_ID || item.name === DSH_REGISTRY_PLUGIN,
    ) ?? {};
  const templatePresets = new Map<string, Record<string, unknown>>();
  for (const item of templateInsert) {
    if (
      item.name === DSH_PRESET_PLUGIN &&
      isYamlRecord(item.config) &&
      typeof item.config.id === "string"
    ) {
      templatePresets.set(item.config.id, item);
    }
  }

  const mergedInsert: Record<string, unknown>[] = [];
  let hasRegistry = false;
  const seenSddIds = new Set<string>();

  for (const rawItem of existingInsert) {
    if (!isYamlRecord(rawItem)) {
      conflicts.push(
        dshConflict(
          "setting_conflict",
          filePath,
          "insert",
          'DSH Cordis "insert" items must be YAML mappings.',
        ),
      );
      continue;
    }
    if (
      rawItem.id === DSH_REGISTRY_ID ||
      rawItem.name === DSH_REGISTRY_PLUGIN
    ) {
      hasRegistry = true;
      mergedInsert.push(
        validateAndMergeDshRegistry(
          filePath,
          rawItem,
          templateRegistry,
          conflicts,
        ),
      );
      continue;
    }
    const resolved = resolveDshSddPresetEntry(
      filePath,
      rawItem,
      templatePresets,
      conflicts,
    );
    if (resolved.matchedId !== undefined) seenSddIds.add(resolved.matchedId);
    if (resolved.keep !== undefined) mergedInsert.push(resolved.keep);
  }

  if (!hasRegistry) mergedInsert.unshift({ ...templateRegistry });
  for (const [id, preset] of templatePresets) {
    if (!seenSddIds.has(id)) mergedInsert.push(preset);
  }
  return mergedInsert;
}

export function mergeDshCordisPatchYaml(
  filePath: string,
  templateContent: string,
  existingContent: string,
): PlatformPreparedContent {
  const parsedTpl = parseYamlDocument(templateContent);
  if (
    !parsedTpl.ok ||
    !isYamlRecord(parsedTpl.data) ||
    !Array.isArray(parsedTpl.data.insert)
  ) {
    throw new ConfigConflictError([
      dshConflict(
        "malformed_config",
        filePath,
        "insert",
        `Malformed template YAML in "${filePath}".`,
        parsedTpl.ok ? 1 : parsedTpl.error.line,
      ),
    ]);
  }

  const parsedExisting = parseYamlDocument(existingContent);
  if (!parsedExisting.ok) {
    throw new ConfigConflictError([
      dshConflict(
        "malformed_config",
        filePath,
        "insert",
        `Malformed YAML in "${filePath}": ${parsedExisting.error.message}`,
        parsedExisting.error.line,
      ),
    ]);
  }
  if (
    !isYamlRecord(parsedExisting.data) ||
    (parsedExisting.data.insert !== undefined &&
      !Array.isArray(parsedExisting.data.insert))
  ) {
    throw new ConfigConflictError([
      dshConflict(
        "setting_conflict",
        filePath,
        "insert",
        `DSH Cordis patch "${filePath}" must define a YAML mapping with an "insert" sequence.`,
      ),
    ]);
  }

  const conflicts: ConfigConflictItem[] = [];
  const mergedInsert = validateAndCollectDshEntries(
    filePath,
    parsedExisting.data.insert ?? [],
    parsedTpl.data.insert.filter(isYamlRecord),
    conflicts,
  );
  if (conflicts.length > 0) throw new ConfigConflictError(conflicts);

  const serialized = serializeYamlMapping({
    ...parsedExisting.data,
    insert: mergedInsert,
  });
  const roundTrip = parseYamlDocument(serialized);
  if (!roundTrip.ok) {
    throw new ConfigConflictError([
      dshConflict(
        "malformed_config",
        filePath,
        "insert",
        `Unable to serialize merged YAML for "${filePath}": ${roundTrip.error.message}`,
        roundTrip.error.line,
      ),
    ]);
  }
  return { content: serialized, preservesManagedBlocks: false };
}
