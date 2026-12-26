import { ModuleStageView } from "@/components/verse/module-stage-view";

export default function LocationsModulePage() {
  return (
    <ModuleStageView
      title="Locations"
      phaseLabel="Phase 2"
      description="Manage every physical setting in your manga, its lighting and mood references, and the exact chapters and scenes set inside it."
      plannedFeatures={[
        "Location gallery & region grouping",
        "Atmosphere, lighting & visual notes",
        "Linked chapters & scenes map",
        "Background artwork reference attachment",
      ]}
    />
  );
}
