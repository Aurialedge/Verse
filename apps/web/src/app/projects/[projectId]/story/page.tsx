import { ModuleStageView } from "@/components/verse/module-stage-view";

export default function StoryModulePage() {
  return (
    <ModuleStageView
      title="Story Studio"
      phaseLabel="Phase 2"
      description="An immersive distraction-free writing environment backed by PostgreSQL relational story arcs, chapters, scenes, and structured dialogue lines."
      plannedFeatures={[
        "Arc → Chapter → Scene tree navigation",
        "TipTap rich text editor + dialogue blocks",
        "@character and #location references",
        "Autosave & immutable version snapshots",
        "Real-time Yjs collaboration (Phase 3)",
        "Mode-gated AI Assistant & Approval Diff (Phase 4)",
      ]}
    />
  );
}
