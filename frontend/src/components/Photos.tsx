import { useRef, useState } from "react";
import type { Photo } from "@/types";
import { ImagePlus, X } from "lucide-react";
import { apiUrl } from "@/services/api";

export function PhotoUploader({
  onUpload,
  uploading,
}: {
  onUpload: (file: File, kind: string) => Promise<void>;
  uploading: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState("before");
  const [dragOver, setDragOver] = useState(false);

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    void onUpload(file, kind);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      <div className="mb-2 flex items-center gap-3">
        <span className="label mb-0">Photo evidence</span>
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="input w-auto py-1 text-xs"
          aria-label="Photo type"
        >
          <option value="before">Before (site condition)</option>
          <option value="after">After (site condition)</option>
          <option value="evidence">Evidence</option>
        </select>
      </div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
          dragOver ? "border-brand-500 bg-brand-50" : "border-slate-300"
        }`}
      >
        <ImagePlus className={`h-8 w-8 ${uploading ? "animate-pulse text-brand-600" : "text-slate-400"}`} aria-hidden="true" />
        <div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-sm font-bold text-brand-700 hover:text-brand-800"
            disabled={uploading}
          >
            Upload {kind} photo
          </button>
          <p className="mt-1 text-xs text-slate-500">or drag &amp; drop · max 10&nbsp;MB · JPG/PNG/WebP</p>
        </div>
        {uploading && <p className="text-xs font-medium text-brand-700">Uploading…</p>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}

const KIND_LABEL: Record<string, string> = { before: "Before", after: "After", evidence: "Evidence" };

export function PhotoGallery({ photos }: { photos: Photo[] }) {
  const [lightbox, setLightbox] = useState<Photo | null>(null);
  if (photos.length === 0) {
    return <p className="text-sm text-slate-500">No photos uploaded yet.</p>;
  }
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((p) => (
          <button
            key={p.id}
            onClick={() => setLightbox(p)}
            className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
            aria-label={`Open ${KIND_LABEL[p.kind] ?? p.kind} photo`}
          >
            <img
              src={apiUrl(p.url)}
              alt={`${KIND_LABEL[p.kind] ?? p.kind} photo`}
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
              loading="lazy"
            />
            <span className="absolute left-2 top-2 rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              {KIND_LABEL[p.kind] ?? p.kind}
            </span>
          </button>
        ))}
      </div>
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            className="absolute right-5 top-5 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Close photo"
            onClick={() => setLightbox(null)}
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={apiUrl(lightbox.url)}
            alt={`${KIND_LABEL[lightbox.kind] ?? lightbox.kind} photo`}
            className="max-h-[85vh] max-w-full rounded-lg shadow-lift"
          />
        </div>
      )}
    </div>
  );
}