import { WorkspaceShell } from "@/components/verse/workspace-shell";

export default function ProjectLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
