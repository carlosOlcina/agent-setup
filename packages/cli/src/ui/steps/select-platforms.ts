import { AGENT_PLATFORMS, PLATFORM_METADATA } from "../../const/index.js";
import type {
  AgentPlatform,
  ProjectDetectionResult,
  PromptAdapter,
  PromptOption,
} from "../../interfaces/index.js";
import { unwrapPrompt } from "../clack-adapter.js";

export async function selectTargetPlatforms(
  prompts: PromptAdapter,
  mode: "init" | "add",
  detection: ProjectDetectionResult,
  preselectedPlatforms?: readonly AgentPlatform[],
): Promise<readonly AgentPlatform[]> {
  if (preselectedPlatforms !== undefined && preselectedPlatforms.length > 0) {
    return preselectedPlatforms;
  }

  const platformOptions: PromptOption<AgentPlatform>[] = AGENT_PLATFORMS.map(
    (id) => {
      const meta = PLATFORM_METADATA[id];
      const isDetected = detection.existingPlatforms.includes(id);
      return {
        value: id,
        label: meta.label,
        hint: isDetected
          ? `(detected) ${meta.toolsSummary}`
          : meta.toolsSummary,
      };
    },
  );

  const initialSelection =
    mode === "init" && detection.existingPlatforms.length > 0
      ? detection.existingPlatforms
      : undefined;

  return unwrapPrompt(
    prompts,
    await prompts.multiselect<AgentPlatform>({
      message:
        mode === "init"
          ? "Select AI agent platforms to configure (space to toggle, enter to confirm)"
          : "Select AI agent platforms to add (space to toggle, enter to confirm)",
      initialValues: initialSelection,
      required: true,
      options: platformOptions,
    }),
  );
}
