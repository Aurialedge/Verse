import { ModuleStageView } from "@/components/verse/module-stage-view";

export default function VisualStudioModulePage() {
  return (
    <ModuleStageView
      title="Visual Studio"
      phaseLabel="Phase 5"
      creatorModeRestricted
      description="Generate, compare, refine, and approve character artwork, backgrounds, and manga panels conditioned on your approved project references."
      plannedFeatures={[
        "Character & location reference conditioning",
        "Prompt, negative prompt & aspect controls",
        "Async variation generation via BullMQ + ComfyUI",
        "Side-by-side preview & comparison slider",
        "Explicit Approve / Reject → Assets library",
        "Full generation history & prompt versioning",
      ]}
    />
  );
}
