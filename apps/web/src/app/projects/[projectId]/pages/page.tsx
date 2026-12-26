import { ModuleStageView } from "@/components/verse/module-stage-view";

export default function MangaPagesModulePage() {
  return (
    <ModuleStageView
      title="Manga Composer"
      phaseLabel="Phase 5"
      description="A React Konva canvas studio storing structured panel layouts, cropped artwork, and editable speech bubbles — never flattened-only diffusion text."
      plannedFeatures={[
        "Multi-panel templates (4-koma, asymmetric, spreads)",
        "Drag, drop, resize & reorder panels",
        "Lossless image crop & pan inside frames",
        "Editable speech, thought, shout & narration bubbles",
        "Undo/redo, zoom, RTL/LTR preview reader",
        "High-resolution PNG & multi-page PDF export",
      ]}
    />
  );
}
