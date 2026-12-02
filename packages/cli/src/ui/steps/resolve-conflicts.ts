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
  const conflictCandidates = probePlan.operations.filter((op) => {
    if (!existingSet.has(op.relativePath)) {
      return false;
    }
    return mode === "add" ? op.category === "platform" : true;
  });

  if (conflictCandidates.length === 0) {
    return "skip";
  }

  const managedHint =
    detection.agentsManagedBlocks.length > 0
      ? `Preserves ${detection.agentsManagedBlocks.map((b) => b.id).join(", ")} managed block(s) in AGENTS.md`
      : "Replaces existing files while preserving any <!-- BEGIN:... --> managed blocks";

  return unwrapPrompt(
    prompts,
    await prompts.select<Exclude<ConflictPolicy, "prompt">>({
      message: `${String(conflictCandidates.length)} existing target file(s) found. How should conflicts be handled?`,
      initialValue: "skip",
      options: [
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
