import type { Guide } from "../interfaces/guide.interface.ts";

export const sddWorkflow: Guide = {
  id: "sdd-workflow",
  title: "SDD workflow",
  summary:
    "Understand the five agents, specification approval, implementation, review and delivery.",
  keywords: [
    "Spec Driven Development",
    "leader",
    "spec_author",
    "implementer",
    "reviewer",
    "commiter",
    "EARS",
    "approval",
  ],
  sections: [
    {
      heading: "Five roles",
      blocks: [
        {
          type: "paragraph",
          text: "The leader orchestrates one feature at a time. spec_author writes the requirements, design and task checklist. implementer implements the approved tasks and verifies them. reviewer checks implementation and requirement traceability. commiter prepares atomic commits and the pull request after acceptance.",
        },
      ],
    },
    {
      heading: "Specification and approval",
      blocks: [
        {
          type: "paragraph",
          text: "Register the feature in feature_list.json as pending. For sdd: true, author specs/<feature>/requirements.md using EARS, design.md and tasks.md. Transition to spec_ready and obtain human approval before implementation.",
        },
        {
          type: "paragraph",
          text: "Move to in_progress, implement the checklist, and map each stable R-number to a concrete automated test. The leader asks the reviewer to verify all requirements and project verification commands.",
        },
      ],
    },
    {
      heading: "Review and delivery",
      blocks: [
        {
          type: "paragraph",
          text: "After reviewer APPROVED, obtain human acceptance. Then mark the feature done, append the session summary to progress/history.md, clear progress/current.md, and have commiter create atomic commits on feat/<feature>, push and open a PR against main. Record any blockers in progress/current.md and use blocked when appropriate.",
        },
        {
          type: "link",
          label: "Validate a configured repository",
          href: "/docs/guides/cli-reference",
        },
      ],
    },
  ],
};
