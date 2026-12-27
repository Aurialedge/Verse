"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Link2, Plus, Save, Sparkles, Trash2, UserCircle2, X } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import type { AssetDto, CharacterDto, CharacterRoleType } from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError, resolveApiUrl } from "@/lib/api/http-client";
import { ApiErrorBanner } from "@/components/verse/api-state-banner";
import { AutosaveIndicator, type SaveStatus } from "@/components/verse/autosave-indicator";
import { ConfirmDialog } from "@/components/verse/confirm-dialog";
import { EmptyState } from "@/components/verse/empty-state";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const ROLE_TYPES: CharacterRoleType[] = [
  "PROTAGONIST",
  "ANTAGONIST",
  "SUPPORTING",
  "MINOR",
];

function errMsg(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Failed to communicate with the API.";
}

function splitList(raw: string): string[] {
  return raw
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

function charSlug(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function findCharacterPortrait(assets: AssetDto[], charName: string): AssetDto | null {
  const slug = charSlug(charName);
  const firstToken = slug.split("-")[0] ?? slug;
  return (
    assets.find(
      (a) =>
        a.assetKind === "CHARACTER_REF" &&
        (a.tags.some((t) => t.toLowerCase() === slug || t.toLowerCase() === firstToken) ||
          a.filename.toLowerCase().includes(firstToken))
    ) ?? null
  );
}

export default function CharactersModulePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [characters, setCharacters] = React.useState<CharacterDto[]>([]);
  const [assets, setAssets] = React.useState<AssetDto[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [roleFilter, setRoleFilter] = React.useState<CharacterRoleType | "ALL">("ALL");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Create dialog
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newRole, setNewRole] = React.useState<CharacterRoleType>("PROTAGONIST");
  const [newAge, setNewAge] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  // Inspector draft fields
  const [draftName, setDraftName] = React.useState("");
  const [draftAge, setDraftAge] = React.useState("");
  const [draftGender, setDraftGender] = React.useState("");
  const [draftRole, setDraftRole] = React.useState<CharacterRoleType>("SUPPORTING");
  const [draftAppearance, setDraftAppearance] = React.useState("");
  const [draftPersonality, setDraftPersonality] = React.useState("");
  const [draftBackstory, setDraftBackstory] = React.useState("");
  const [draftAbilities, setDraftAbilities] = React.useState("");
  const [draftWeaknesses, setDraftWeaknesses] = React.useState("");
  const [draftMotivations, setDraftMotivations] = React.useState("");
  const [draftArc, setDraftArc] = React.useState("");
  const [saveStatus, setSaveStatus] = React.useState<SaveStatus>("saved");

  // Relationship form
  const [relTargetId, setRelTargetId] = React.useState("");
  const [relType, setRelType] = React.useState("Rival");
  const [relDesc, setRelDesc] = React.useState("");
  const [relAdding, setRelAdding] = React.useState(false);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = React.useState<CharacterDto | null>(null);

  const selected = characters.find((c) => c.id === selectedId) ?? null;

  const hydrateDraft = React.useCallback((c: CharacterDto | null) => {
    if (!c) return;
    setDraftName(c.name);
    setDraftAge(c.ageLabel ?? "");
    setDraftGender(c.genderPresentation ?? "");
    setDraftRole(c.roleType);
    setDraftAppearance(c.physicalAppearance ?? "");
    setDraftPersonality(c.personality ?? "");
    setDraftBackstory(c.backstory ?? "");
    setDraftAbilities((c.abilities ?? []).join(", "));
    setDraftWeaknesses((c.weaknesses ?? []).join(", "));
    setDraftMotivations(c.motivations ?? "");
    setDraftArc(c.developmentArc ?? "");
    setSaveStatus("saved");
  }, []);

  const loadCharacters = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, assetList] = await Promise.all([
        verseApi.characters.list(projectId),
        verseApi.assets.list(projectId).catch(() => []),
      ]);
      setCharacters(list);
      setAssets(assetList);
      if (list.length > 0) {
        setSelectedId((prev) => {
          const stillExists = prev && list.some((c) => c.id === prev);
          return stillExists ? prev : list[0].id;
        });
      }
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void loadCharacters();
  }, [loadCharacters]);

  React.useEffect(() => {
    hydrateDraft(selected);
  }, [selected, hydrateDraft]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const created = await verseApi.characters.create(projectId, {
        name: newName.trim(),
        roleType: newRole,
        ageLabel: newAge.trim(),
      });
      setCharacters((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setNewName("");
      setNewAge("");
      setCreateOpen(false);
      toast.success(`Created sheet for ${created.name}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaveStatus("saving");
    try {
      const updated = await verseApi.characters.update(projectId, selected.id, {
        name: draftName.trim() || selected.name,
        ageLabel: draftAge.trim(),
        genderPresentation: draftGender.trim(),
        roleType: draftRole,
        physicalAppearance: draftAppearance,
        personality: draftPersonality,
        backstory: draftBackstory,
        abilities: splitList(draftAbilities),
        weaknesses: splitList(draftWeaknesses),
        motivations: draftMotivations,
        developmentArc: draftArc,
        expectedVersion: selected.version,
      });
      setCharacters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSaveStatus("saved");
      toast.success("Character sheet saved");
    } catch (err) {
      setSaveStatus("error");
      toast.error(errMsg(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await verseApi.characters.remove(projectId, deleteTarget.id);
      setCharacters((prev) => {
        const next = prev.filter((c) => c.id !== deleteTarget.id);
        if (selectedId === deleteTarget.id) {
          setSelectedId(next[0]?.id ?? null);
        }
        return next;
      });
      toast.success(`Deleted ${deleteTarget.name}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleAddRelationship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !relTargetId || !relType.trim()) return;
    setRelAdding(true);
    try {
      const rel = await verseApi.characters.addRelationship(projectId, selected.id, {
        targetCharacterId: relTargetId,
        relationshipType: relType.trim(),
        description: relDesc.trim(),
      });
      setCharacters((prev) =>
        prev.map((c) =>
          c.id === selected.id
            ? { ...c, relationships: [...c.relationships, rel] }
            : c
        )
      );
      setRelTargetId("");
      setRelDesc("");
      toast.success("Relationship linked");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setRelAdding(false);
    }
  };

  const visibleList =
    roleFilter === "ALL"
      ? characters
      : characters.filter((c) => c.roleType === roleFilter);
  const otherCharacters = characters.filter((c) => c.id !== selected?.id);

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-8 space-y-6">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete character "${deleteTarget?.name ?? ""}"?`}
        description="This removes the character sheet from the active cast list (soft delete)."
        confirmLabel="Delete character"
        onConfirm={handleDelete}
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="rounded-[4px]">
          <DialogHeader>
            <DialogTitle>New Character Sheet</DialogTitle>
            <DialogDescription>Start a structured settei profile for your cast.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="c-name">Character Name</Label>
              <Input
                id="c-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ren Takahashi"
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="c-role">Role</Label>
                <select
                  id="c-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as CharacterRoleType)}
                  className="h-9 w-full rounded-[3px] border border-line-default bg-surface px-2.5 text-xs text-fg focus:outline-none focus:border-accent"
                >
                  {ROLE_TYPES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-age">Age / Era</Label>
                <Input
                  id="c-age"
                  value={newAge}
                  onChange={(e) => setNewAge(e.target.value)}
                  placeholder="19"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={creating}>
                {creating ? "Creating…" : "Create Sheet"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
            設定資料 · Settei Archive
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[-0.025em]">
            Characters
          </h1>
          <p className="mt-1 text-xs text-fg-secondary">
            Cast gallery, structured profiles, abilities, weaknesses, arcs, and directed relationships.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New Character
        </Button>
      </header>

      {error && <ApiErrorBanner message={error} onRetry={loadCharacters} />}

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
          <div className="h-96 animate-pulse rounded-[4px] border border-line bg-surface/60" />
          <div className="h-96 animate-pulse rounded-[4px] border border-line bg-surface/60" />
        </div>
      ) : characters.length === 0 ? (
        <EmptyState
          icon={UserCircle2}
          title="No characters in this universe yet"
          description="Create your first settei sheet to track silhouette cues, backstory, abilities, and cast relationships."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create First Character
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr] items-start">
          {/* Left Cast Roster */}
          <aside className="rounded-[4px] border border-line bg-surface overflow-hidden">
            <div className="flex flex-wrap gap-1 border-b border-line p-2.5 bg-elevated/50">
              {(["ALL", ...ROLE_TYPES] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={cn(
                    "rounded-[2px] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.06em] cursor-pointer",
                    roleFilter === r
                      ? "bg-accent text-[#FBF8F1]"
                      : "text-fg-secondary hover:bg-subtle"
                  )}
                >
                  {r === "ALL" ? "All" : r.slice(0, 5)}
                </button>
              ))}
            </div>
            <ul className="divide-y divide-line max-h-[680px] overflow-y-auto">
              {visibleList.map((char) => {
                const active = char.id === selected?.id;
                const portrait = findCharacterPortrait(assets, char.name);
                return (
                  <li key={char.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(char.id)}
                      className={cn(
                        "w-full text-left px-3.5 py-3 transition-colors cursor-pointer flex items-center gap-3",
                        active ? "bg-accent-soft border-l-2 border-accent" : "hover:bg-subtle/50"
                      )}
                    >
                      {portrait ? (
                        <img
                          src={resolveApiUrl(portrait.downloadUrl)}
                          alt={char.name}
                          className="h-11 w-9 rounded-[2px] object-cover object-top border border-line-default shrink-0"
                        />
                      ) : (
                        <span className="flex h-11 w-9 items-center justify-center rounded-[2px] border border-line bg-elevated font-display text-xs font-semibold text-fg-muted shrink-0">
                          {char.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-sm font-semibold text-fg truncate">
                          {char.name}
                        </p>
                        <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-fg-muted mt-0.5">
                          {char.roleType} {char.ageLabel ? `· ${char.ageLabel}` : ""}
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-fg-muted shrink-0">
                        v{char.version}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Right Detailed Settei Sheet */}
          {selected && (
            <section className="rounded-[4px] border border-line bg-surface p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
                    Character Sheet · v{selected.version}
                  </span>
                  <h2 className="font-display text-2xl font-semibold text-fg mt-0.5">
                    {selected.name}
                  </h2>
                </div>
                <div className="flex items-center gap-2.5">
                  <AutosaveIndicator status={saveStatus} />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete character"
                    onClick={() => setDeleteTarget(selected)}
                    className="text-fg-muted hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" onClick={handleSave} disabled={saveStatus === "saving"}>
                    <Save className="h-3.5 w-3.5" />
                    Save Sheet
                  </Button>
                </div>
              </div>

              {/* Character Reference Portrait */}
              {(() => {
                const portrait = findCharacterPortrait(assets, selected.name);
                return (
                  <div className="grid gap-5 sm:grid-cols-[190px_1fr] items-start rounded-[3px] border border-line bg-elevated/40 p-4">
                    <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[2px] border border-line-default bg-surface">
                      {portrait ? (
                        <img
                          src={resolveApiUrl(portrait.downloadUrl)}
                          alt={`${selected.name} reference portrait`}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center p-3 text-center gap-2">
                          <UserCircle2 className="h-8 w-8 text-fg-muted" />
                          <span className="font-mono text-[10px] text-fg-muted">
                            No portrait linked
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="space-y-3 py-1">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-accent">
                          Identity Reference Sheet
                        </p>
                        <p className="mt-1 text-xs text-fg-secondary leading-relaxed">
                          {selected.physicalAppearance ||
                            "Add silhouette, hair, garment, and eye cues below so Visual Studio keeps identity consistent across panels."}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" size="xs" asChild>
                          <Link href={`/projects/${projectId}/visual-studio`}>
                            <Sparkles className="h-3 w-3" />
                            Generate Variations
                          </Link>
                        </Button>
                        <Button variant="outline" size="xs" asChild>
                          <Link href={`/projects/${projectId}/pages`}>
                            Use in Manga Composer
                          </Link>
                        </Button>
                      </div>
                      {portrait && (
                        <p className="font-mono text-[9px] text-fg-muted">
                          Asset: {portrait.filename} · sha:{portrait.sha256.slice(0, 8)}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label>Full Name</Label>
                  <Input value={draftName} onChange={(e) => setDraftName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Role</Label>
                  <select
                    value={draftRole}
                    onChange={(e) => setDraftRole(e.target.value as CharacterRoleType)}
                    className="h-9 w-full rounded-[3px] border border-line-default bg-surface px-2.5 text-xs text-fg focus:outline-none focus:border-accent"
                  >
                    {ROLE_TYPES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Age / Label</Label>
                  <Input value={draftAge} onChange={(e) => setDraftAge(e.target.value)} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Gender / Presentation</Label>
                  <Input
                    value={draftGender}
                    onChange={(e) => setDraftGender(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Core Motivations</Label>
                  <Input
                    value={draftMotivations}
                    onChange={(e) => setDraftMotivations(e.target.value)}
                    placeholder="What drives them forward?"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Physical Appearance & Silhouette Notes</Label>
                  <Textarea
                    rows={4}
                    value={draftAppearance}
                    onChange={(e) => setDraftAppearance(e.target.value)}
                    placeholder="Posture, hair silhouette, signature garment, scars…"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Personality & Voice</Label>
                  <Textarea
                    rows={4}
                    value={draftPersonality}
                    onChange={(e) => setDraftPersonality(e.target.value)}
                    placeholder="Cadence, contradictions, habits under stress…"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Backstory</Label>
                <Textarea
                  rows={4}
                  value={draftBackstory}
                  onChange={(e) => setDraftBackstory(e.target.value)}
                  placeholder="Formative events before the story begins."
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Abilities (comma-separated)</Label>
                  <Input
                    value={draftAbilities}
                    onChange={(e) => setDraftAbilities(e.target.value)}
                    placeholder="Ink Binding, Dead-Reckoning"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Weaknesses / Costs (comma-separated)</Label>
                  <Input
                    value={draftWeaknesses}
                    onChange={(e) => setDraftWeaknesses(e.target.value)}
                    placeholder="Vertigo, Blood loss"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Development Arc</Label>
                <Textarea
                  rows={3}
                  value={draftArc}
                  onChange={(e) => setDraftArc(e.target.value)}
                  placeholder="How they fracture and transform across volumes."
                />
              </div>

              {/* Typed Relationships */}
              <div className="border-t border-line pt-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-accent" />
                  <h3 className="font-display text-base font-semibold">Cast Relationships</h3>
                </div>

                {selected.relationships.length === 0 ? (
                  <p className="text-xs text-fg-muted italic">
                    No relationships mapped from {selected.name} yet.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {selected.relationships.map((rel) => (
                      <div
                        key={rel.id}
                        className="rounded-[3px] border border-line bg-elevated/60 px-3.5 py-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-semibold text-fg">
                            {rel.targetCharacterName}
                          </span>
                          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-accent">
                            {rel.relationshipType}
                          </span>
                        </div>
                        {rel.description && (
                          <p className="mt-1 text-xs text-fg-secondary">{rel.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {otherCharacters.length > 0 && (
                  <form
                    onSubmit={handleAddRelationship}
                    className="grid gap-2.5 sm:grid-cols-[1fr_140px_1fr_auto] items-end pt-2 border-t border-line/60"
                  >
                    <div className="space-y-1">
                      <Label>Target Character</Label>
                      <select
                        value={relTargetId}
                        onChange={(e) => setRelTargetId(e.target.value)}
                        className="h-9 w-full rounded-[3px] border border-line-default bg-surface px-2.5 text-xs text-fg focus:outline-none focus:border-accent"
                        required
                      >
                        <option value="">Select…</option>
                        {otherCharacters.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Type</Label>
                      <Input
                        value={relType}
                        onChange={(e) => setRelType(e.target.value)}
                        placeholder="Mentor, Rival…"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Note</Label>
                      <Input
                        value={relDesc}
                        onChange={(e) => setRelDesc(e.target.value)}
                        placeholder="Unspoken debt from Act I"
                      />
                    </div>
                    <Button type="submit" variant="secondary" size="sm" disabled={relAdding}>
                      {relAdding ? "Linking…" : "Link"}
                    </Button>
                  </form>
                )}
                {otherCharacters.length === 0 && (
                  <p className="text-[11px] text-fg-muted flex items-center gap-1.5">
                    <X className="h-3 w-3" />
                    Add a second character to link cast relationships.
                  </p>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
