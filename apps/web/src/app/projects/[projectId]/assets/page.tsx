"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Download, FolderKanban, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import type { AssetDto, AssetKind } from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError, resolveApiUrl } from "@/lib/api/http-client";
import { ApiErrorBanner } from "@/components/verse/api-state-banner";
import { ConfirmDialog } from "@/components/verse/confirm-dialog";
import { EmptyState } from "@/components/verse/empty-state";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const ASSET_KINDS: AssetKind[] = [
  "CHARACTER_REF",
  "BACKGROUND",
  "PANEL",
  "UPLOAD",
  "EXPORT",
];

const MAX_BYTES = 12 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function errMsg(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Failed to communicate with the API.";
}

export default function AssetsModulePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [assets, setAssets] = React.useState<AssetDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [kindFilter, setKindFilter] = React.useState<AssetKind | "ALL">("ALL");
  const [uploadKind, setUploadKind] = React.useState<AssetKind>("CHARACTER_REF");
  const [uploadTags, setUploadTags] = React.useState("");
  const [dragging, setDragging] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<AssetDto | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadAssets = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAssets(await verseApi.assets.list(projectId));
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const handleFile = async (file: File) => {
    if (!ALLOWED_MIME.has(file.type)) {
      toast.error("Only PNG, JPEG, and WebP images are permitted.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("File exceeds the 12 MB upload limit.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await verseApi.assets.upload(projectId, file, uploadKind, uploadTags);
      setAssets((prev) => [uploaded, ...prev]);
      setUploadTags("");
      toast.success(`Uploaded "${uploaded.filename}"`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await verseApi.assets.remove(projectId, deleteTarget.id);
      setAssets((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      toast.success(`Deleted "${deleteTarget.filename}"`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleteTarget(null);
    }
  };

  const visible =
    kindFilter === "ALL" ? assets : assets.filter((a) => a.assetKind === kindFilter);

  const totalBytes = assets.reduce((acc, a) => acc + a.byteSize, 0);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 lg:px-8 space-y-6">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.filename ?? ""}"?`}
        description="Removes the asset from the project library (soft delete)."
        confirmLabel="Delete asset"
        onConfirm={handleDelete}
      />

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
            資料室 · Asset Vault
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[-0.025em]">
            Assets
          </h1>
          <p className="mt-1 text-xs text-fg-secondary">
            Verified PNG, JPEG, and WebP artwork with magic-byte checks, SHA-256 checksums, and quota enforcement.
          </p>
        </div>
        <div className="font-mono text-[11px] text-fg-muted border border-line px-3 py-1.5 rounded-[3px] bg-surface">
          {assets.length} files · {formatBytes(totalBytes)}
        </div>
      </header>

      {/* Upload Dropzone */}
      <section className="rounded-[4px] border border-line bg-surface p-5 space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="asset-kind">Asset Kind</Label>
            <select
              id="asset-kind"
              value={uploadKind}
              onChange={(e) => setUploadKind(e.target.value as AssetKind)}
              className="h-9 w-full rounded-[3px] border border-line-default bg-elevated px-2.5 text-xs text-fg focus:outline-none focus:border-accent"
            >
              {ASSET_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 space-y-1">
            <Label htmlFor="asset-tags">Tags (comma-separated)</Label>
            <Input
              id="asset-tags"
              value={uploadTags}
              onChange={(e) => setUploadTags(e.target.value)}
              placeholder="sheet, ink, rooftop, vol-1"
            />
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer.files[0];
            if (dropped) void handleFile(dropped);
          }}
          className={cn(
            "flex flex-col items-center justify-center rounded-[4px] border border-dashed px-6 py-8 text-center transition-colors",
            dragging
              ? "border-accent bg-accent-soft"
              : "border-line-strong bg-elevated/40 hover:bg-elevated/70"
          )}
        >
          <UploadCloud className="h-6 w-6 text-accent" />
          <p className="mt-2 text-sm font-medium text-fg">
            {uploading ? "Verifying signature & uploading…" : "Drop artwork here or browse"}
          </p>
          <p className="mt-1 font-mono text-[10px] text-fg-muted">
            PNG · JPEG · WebP · Max 12 MB
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={uploading}
            className="mt-4"
            onClick={() => fileInputRef.current?.click()}
          >
            Choose File
          </Button>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(["ALL", ...ASSET_KINDS] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKindFilter(k)}
            className={cn(
              "rounded-[3px] border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] cursor-pointer",
              kindFilter === k
                ? "border-accent bg-accent-soft text-accent"
                : "border-line bg-surface text-fg-secondary hover:text-fg"
            )}
          >
            {k}
          </button>
        ))}
      </div>

      {error && <ApiErrorBanner message={error} onRetry={loadAssets} />}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-[4px] border border-line bg-surface/60" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No assets uploaded yet"
          description="Upload reference sheets, background sketches, textures, and finished panels."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((asset) => {
            const url = resolveApiUrl(asset.downloadUrl);
            return (
              <article
                key={asset.id}
                className="group overflow-hidden rounded-[4px] border border-line bg-surface flex flex-col"
              >
                <div className="relative h-44 bg-elevated overflow-hidden border-b border-line">
                  {/* Authenticated image served by the NestJS backend */}
                  <img
                    src={url}
                    alt={asset.filename}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <span className="absolute left-2 top-2 rounded-[2px] bg-canvas/85 backdrop-blur-sm border border-line px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-fg">
                    {asset.assetKind}
                  </span>
                </div>
                <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                  <div>
                    <p className="text-xs font-semibold text-fg truncate">{asset.filename}</p>
                    <p className="font-mono text-[10px] text-fg-muted mt-0.5">
                      {formatBytes(asset.byteSize)} · {asset.mimeType} · sha:{asset.sha256.slice(0, 8)}
                    </p>
                    {asset.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {asset.tags.map((t) => (
                          <span
                            key={t}
                            className="font-mono text-[9px] text-fg-muted bg-elevated border border-line px-1.5 py-0.5 rounded-[2px]"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-line">
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-fg-secondary hover:text-accent"
                    >
                      <Download className="h-3 w-3" />
                      Open
                    </a>
                    <button
                      type="button"
                      aria-label={`Delete ${asset.filename}`}
                      onClick={() => setDeleteTarget(asset)}
                      className="text-fg-muted hover:text-danger p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
