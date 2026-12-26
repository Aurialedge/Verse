import { ModuleStageView } from "@/components/verse/module-stage-view";

export default function AssetsModulePage() {
  return (
    <ModuleStageView
      title="Assets Library"
      phaseLabel="Phase 2"
      description="Centralized object-storage asset management backed by MinIO / local disk drivers, MIME validation, SHA-256 deduplication, and version lineage."
      plannedFeatures={[
        "Tag & category filtering (Refs, BGs, Panels, Exports)",
        "Drag-and-drop upload with magic-byte validation",
        "Storage quota meter & thumbnail generation",
        "Asset version replacement history",
        "Usage links showing linked panels & characters",
      ]}
    />
  );
}
