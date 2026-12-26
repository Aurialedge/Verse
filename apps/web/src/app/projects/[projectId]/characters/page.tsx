import { ModuleStageView } from "@/components/verse/module-stage-view";

export default function CharactersModulePage() {
  return (
    <ModuleStageView
      title="Character Studio"
      phaseLabel="Phase 2"
      description="Structured character records connected directly to your scenes, relationships, visual reference sheets, and continuity memory."
      plannedFeatures={[
        "Searchable & role-filtered character gallery",
        "Appearance, personality, backstory & arc",
        "Abilities, weaknesses & motivations",
        "Typed character relationship mapping",
        "Approved visual reference sheets",
        "Mode-gated portrait generation trigger (Phase 5)",
      ]}
    />
  );
}
