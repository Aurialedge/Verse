import { ModuleStageView } from "@/components/verse/module-stage-view";

export default function WorldModulePage() {
  return (
    <ModuleStageView
      title="World Building"
      phaseLabel="Phase 2"
      description="Build living fictional universes with structured rules, power systems, factions, categorized lore entries, and chronological timelines."
      plannedFeatures={[
        "Setting & historical background bible",
        "World rules, laws & power systems",
        "Factions & organizations directory",
        "Searchable tagged lore entries",
        "Ordered historical timelines & events",
        "Universe-tier AI narrative memory (Phase 4)",
      ]}
    />
  );
}
