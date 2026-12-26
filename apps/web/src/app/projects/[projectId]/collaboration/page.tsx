import { ModuleStageView } from "@/components/verse/module-stage-view";

export default function CollaborationModulePage() {
  return (
    <ModuleStageView
      title="Collaboration Studio"
      phaseLabel="Phase 3"
      description="Manage project members, invitations, RBAC role assignments, live presence, anchored review threads, and complete activity/audit trails."
      plannedFeatures={[
        "Invite collaborators with expiring signed tokens",
        "Role assignment (Owner / Admin / Writer / Illustrator / Editor / Viewer)",
        "Instant socket revocation on member removal",
        "Live room presence & activity timeline",
        "Anchored review threads across chapters, scenes & panels",
        "Version snapshot restoration",
      ]}
    />
  );
}
