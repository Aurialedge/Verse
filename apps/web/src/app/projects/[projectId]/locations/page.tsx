"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { LocationDto } from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";
import { ApiErrorBanner } from "@/components/verse/api-state-banner";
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

function errMsg(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Failed to communicate with the API.";
}

export default function LocationsModulePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [locations, setLocations] = React.useState<LocationDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<LocationDto | null>(null);
  const [name, setName] = React.useState("");
  const [region, setRegion] = React.useState("");
  const [atmosphere, setAtmosphere] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<LocationDto | null>(null);

  const loadLocations = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setLocations(await verseApi.universe.listLocations(projectId));
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void loadLocations();
  }, [loadLocations]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setRegion("");
    setAtmosphere("");
    setDescription("");
    setDialogOpen(true);
  };

  const openEdit = (loc: LocationDto) => {
    setEditing(loc);
    setName(loc.name);
    setRegion(loc.region);
    setAtmosphere(loc.atmosphere);
    setDescription(loc.description);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        const updated = await verseApi.universe.updateLocation(projectId, editing.id, {
          name: name.trim(),
          region: region.trim(),
          atmosphere: atmosphere.trim(),
          description: description.trim(),
          expectedVersion: editing.version,
        });
        setLocations((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
        toast.success(`Updated "${updated.name}"`);
      } else {
        const created = await verseApi.universe.createLocation(projectId, {
          name: name.trim(),
          region: region.trim(),
          atmosphere: atmosphere.trim(),
          description: description.trim(),
        });
        setLocations((prev) => [created, ...prev]);
        toast.success(`Added "${created.name}" to atlas`);
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await verseApi.universe.deleteLocation(projectId, deleteTarget.id);
      setLocations((prev) => prev.filter((l) => l.id !== deleteTarget.id));
      toast.success(`Removed "${deleteTarget.name}"`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleteTarget(null);
    }
  };

  const filtered = locations.filter((l) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      l.name.toLowerCase().includes(q) ||
      l.region.toLowerCase().includes(q) ||
      l.atmosphere.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 lg:px-8 space-y-6">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Remove "${deleteTarget?.name ?? ""}"?`}
        description="This location is soft-deleted from the project atlas."
        confirmLabel="Remove location"
        onConfirm={handleDelete}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg rounded-[4px]">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Location Sheet" : "Register Location"}</DialogTitle>
            <DialogDescription>
              Capture geography, atmospheric cues, and architectural notes for illustrators and writers.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="loc-name">Location Name</Label>
                <Input
                  id="loc-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Shinjuku Overpass #7"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-region">Region / District</Label>
                <Input
                  id="loc-region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="Lower Ward"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="loc-atmo">Atmosphere & Lighting</Label>
              <Input
                id="loc-atmo"
                value={atmosphere}
                onChange={(e) => setAtmosphere(e.target.value)}
                placeholder="Sodium fog, wet slate rooftops, distant tram chimes"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="loc-desc">Architectural & Story Notes</Label>
              <Textarea
                id="loc-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Key landmarks, sightlines for establishing panels, and narrative significance."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save Changes" : "Add Location"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
            舞台設定 · Location Atlas
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[-0.025em]">
            Locations
          </h1>
          <p className="mt-1 text-xs text-fg-secondary">
            Setting sheets for establishing shots, background reference notes, and scene continuity.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter atlas…"
            className="h-8 w-44 rounded-[3px] text-xs"
          />
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            New Location
          </Button>
        </div>
      </header>

      {error && <ApiErrorBanner message={error} onRetry={loadLocations} />}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-[4px] border border-line bg-surface/60" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title={locations.length === 0 ? "Atlas is empty" : "No matching locations"}
          description="Register districts, interiors, sanctuaries, and recurring establishing-shot locales."
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Register First Location
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((loc, idx) => (
            <article
              key={loc.id}
              className="group flex flex-col justify-between rounded-[4px] border border-line bg-surface p-5 hover:border-line-strong transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
                    LOC {String(idx + 1).padStart(2, "0")} {loc.region ? `· ${loc.region}` : ""}
                  </span>
                  <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100">
                    <button
                      type="button"
                      aria-label={`Edit ${loc.name}`}
                      onClick={() => openEdit(loc)}
                      className="p-1 text-fg-muted hover:text-fg cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${loc.name}`}
                      onClick={() => setDeleteTarget(loc)}
                      className="p-1 text-fg-muted hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <h2 className="mt-2 font-display text-xl font-semibold text-fg">
                  {loc.name}
                </h2>
                {loc.atmosphere && (
                  <p className="mt-1.5 font-mono text-[11px] text-accent/90">
                    {loc.atmosphere}
                  </p>
                )}
                <p className="mt-3 text-xs text-fg-secondary leading-relaxed whitespace-pre-line">
                  {loc.description || "No architectural notes recorded yet."}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-line flex items-center justify-between font-mono text-[10px] text-fg-muted">
                <span>v{loc.version}</span>
                <span>{new Date(loc.updatedAt).toLocaleDateString()}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
