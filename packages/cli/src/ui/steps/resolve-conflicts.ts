import type {
  ConflictPolicy,
  HarnessInstallPlan,
  ProjectDetectionResult,
  PromptAdapter,
} from "../../interfaces/index.js";
import { unwrapPrompt } from "../clack-adapter.js";

export async function resolveConflictPolicy(
  prompts: PromptAdapter,
  mode: "init" | "add",
  detection: ProjectDetectionResult,
  probePlan: HarnessInstallPlan,
  conflictPolicyFlag?: Exclude<ConflictPolicy, "prompt">,
): Promise<Exclude<ConflictPolicy, "prompt">> {
  if (conflictPolicyFlag !== undefined) {
    return conflictPolicyFlag;
  }

  const existingSet = new Set(detection.existingFiles);
  const conflictCandidates = probePlan.operations
    .filter((op) => {
      if (!existingSet.has(op.relativePath)) {
        return false;
      }
      return mode === "add" ? op.category === "platform" : true;
    })
    .map((op) => op.relativePath);

  if (
    probePlan.platforms.includes("claude") &&
    existingSet.has(".claude.json") &&
    !conflictCandidates.includes(".claude.json")
  ) {
    conflictCandidates.push(".claude.json");
  }

  if (conflictCandidates.length === 0) {
    return "merge";
  }

  const managedHint =
    detection.agentsManagedBlocks.length > 0
      ? `Preserves ${detection.agentsManagedBlocks.map((b) => b.id).join(", ")} managed block(s) in AGENTS.md`
      : "Replaces existing files while preserving any <!-- BEGIN:... --> managed blocks";
  const mergeHint =
    detection.agentsManagedBlocks.length > 0
      ? `Non-destructively merges SDD defaults while preserving client settings and ${detection.agentsManagedBlocks.map((b) => b.id).join(", ")}`
      : "Non-destructively merges SDD defaults into existing configs while preserving client settings";

  return unwrapPrompt(
    prompts,
    await prompts.select<Exclude<ConflictPolicy, "prompt">>({
      message: `${String(conflictCandidates.length)} existing target file(s) found. How should conflicts be handled?`,
      initialValue: "merge",
      options: [
        {
          value: "merge",
          label: "Merge SDD defaults non-destructively (recommended)",
          hint: mergeHint,
        },
        {
          value: "skip",
          label: "Skip existing files",
          hint: "Leave existing files unmodified and create only missing files",
        },
        {
          value: "overwrite",
          label: "Overwrite existing files",
          hint: managedHint,
        },
      ],
    }),
  );
}
