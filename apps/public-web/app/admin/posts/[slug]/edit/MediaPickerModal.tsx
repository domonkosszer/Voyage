"use client";

import { useEffect, useState } from "react";
import { Upload, X, Check } from "lucide-react";
import { safeArticleUrl } from "./article-url";
import type { ImageSize } from "@/lib/article-format";

type MediaItem = {
  id: string;
  url: string;
  name: string;
  folder: string;
};

type SingleResult = { mode: "single"; src: string; size: ImageSize; caption: string };
type GalleryResult = { mode: "gallery"; leftSrc: string; rightSrc: string; caption: string };

export function MediaPickerModal({
  mode,
  onClose,
  onInsert,
}: {
  mode: "single" | "gallery";
  onClose: () => void;
  onInsert: (result: SingleResult | GalleryResult) => void;
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [selectedLeft, setSelectedLeft] = useState("");
  const [selectedRight, setSelectedRight] = useState("");
  const [activeSlot, setActiveSlot] = useState<"left" | "right">("left");
  const [size, setSize] = useState<ImageSize>("normal");
  const [caption, setCaption] = useState("");
  const [manualUrl, setManualUrl] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/media", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Media Library konnte nicht geladen werden"))))
      .then((data) => {
        if (active) setItems(Array.isArray(data.items) ? data.items : []);
      })
      .catch((err) => {
        if (active) setError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function pickUrl(url: string) {
    if (mode === "single") {
      setSelectedLeft(url);
    } else if (activeSlot === "left") {
      setSelectedLeft(url);
      if (!selectedRight) setActiveSlot("right");
    } else {
      setSelectedRight(url);
    }
  }

  async function handleUpload(file: File | null) {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("tags", "[]");
      fd.set("folder", "blog");
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload fehlgeschlagen");
      const created = data.item as MediaItem;
      setItems((prev) => [created, ...prev]);
      pickUrl(created.url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  function applyManualUrl() {
    const trimmed = manualUrl.trim();
    if (!safeArticleUrl(trimmed)) {
      setError("Bitte eine gültige HTTP(S)- oder relative Bild-URL eingeben.");
      return;
    }
    setError("");
    pickUrl(trimmed);
    setManualUrl("");
  }

  function submit() {
    if (mode === "single") {
      if (!selectedLeft || !safeArticleUrl(selectedLeft)) {
        setError("Bitte zuerst ein Bild auswählen oder hochladen.");
        return;
      }
      onInsert({ mode: "single", src: selectedLeft, size, caption: caption.trim() });
    } else {
      if (!selectedLeft || !selectedRight || !safeArticleUrl(selectedLeft) || !safeArticleUrl(selectedRight)) {
        setError("Bitte beide Bilder (Links und Rechts) auswählen oder hochladen.");
        return;
      }
      onInsert({ mode: "gallery", leftSrc: selectedLeft, rightSrc: selectedRight, caption: caption.trim() });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Medien einfügen">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-neutral-300 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold">
              {mode === "single" ? "Einzelbild in Artikel einfügen" : "2-Bilder-Doppelbild einfügen"}
            </h2>
            <p className="text-xs text-neutral-500">
              Aus der Media Library wählen, neues Bild hochladen oder Bild-URL eingeben.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Schließen" className="rounded p-1.5 hover:bg-neutral-100">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

          {/* Selection slots */}
          {mode === "gallery" ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveSlot("left")}
                className={`rounded-lg border p-2.5 text-left transition ${activeSlot === "left" ? "border-black ring-2 ring-black/15" : "border-neutral-200"}`}
              >
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">
                  1. Linkes Bild {activeSlot === "left" ? "(aktiv)" : ""}
                </div>
                {selectedLeft ? (
                  <img src={selectedLeft} alt="Links" className="h-28 w-full rounded object-cover" />
                ) : (
                  <div className="flex h-28 items-center justify-center rounded bg-neutral-100 text-xs text-neutral-400">
                    Unten ein Bild wählen
                  </div>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveSlot("right")}
                className={`rounded-lg border p-2.5 text-left transition ${activeSlot === "right" ? "border-black ring-2 ring-black/15" : "border-neutral-200"}`}
              >
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">
                  2. Rechtes Bild {activeSlot === "right" ? "(aktiv)" : ""}
                </div>
                {selectedRight ? (
                  <img src={selectedRight} alt="Rechts" className="h-28 w-full rounded object-cover" />
                ) : (
                  <div className="flex h-28 items-center justify-center rounded bg-neutral-100 text-xs text-neutral-400">
                    Unten ein Bild wählen
                  </div>
                )}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              {selectedLeft && (
                <img src={selectedLeft} alt="Auswahl" className="h-20 w-32 rounded-lg border object-cover" />
              )}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Bildgröße</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSize("small")}
                    className={`rounded border px-3 py-1 text-xs font-medium ${size === "small" ? "border-black bg-black text-white" : "border-neutral-300"}`}
                  >
                    Klein (Icon / Detail)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSize("normal")}
                    className={`rounded border px-3 py-1 text-xs font-medium ${size === "normal" ? "border-black bg-black text-white" : "border-neutral-300"}`}
                  >
                    Normal (Textbreite)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSize("wide")}
                    className={`rounded border px-3 py-1 text-xs font-medium ${size === "wide" ? "border-black bg-black text-white" : "border-neutral-300"}`}
                  >
                    Breit (Editorial Wide)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Upload + Direct URL */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded bg-black px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">
              <Upload size={14} />
              <span>{uploading ? "Lädt hoch..." : "Neues Bild hochladen"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                disabled={uploading}
                onChange={(e) => handleUpload(e.target.files?.[0] || null)}
              />
            </label>
            <span className="text-xs text-neutral-400">oder</span>
            <input
              type="text"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="/blog/first.jpg oder https://..."
              className="min-w-[200px] flex-1 rounded border bg-white px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={applyManualUrl}
              className="rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-neutral-100"
            >
              URL nutzen
            </button>
          </div>

          {/* Caption */}
          <label className="grid gap-1 text-xs font-medium text-neutral-700">
            Bildunterschrift (optional)
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="z.B. Morgentraining am See, 06:15 Uhr"
              className="rounded border px-3 py-2 text-sm"
            />
          </label>

          {/* Media Library Grid */}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-600">
              Media Library ({items.length})
            </div>
            {loading ? (
              <p className="text-xs text-neutral-500">Lade Bilder...</p>
            ) : items.length === 0 ? (
              <p className="text-xs text-neutral-500">Noch keine Bilder in der Library. Lade oben einfach eins hoch.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {items.map((item) => {
                  const isLeft = selectedLeft === item.url;
                  const isRight = mode === "gallery" && selectedRight === item.url;
                  const chosen = isLeft || isRight;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => pickUrl(item.url)}
                      className={`group relative overflow-hidden rounded-lg border text-left transition ${chosen ? "border-black ring-2 ring-black/25" : "border-neutral-200 hover:border-neutral-400"}`}
                    >
                      <img src={item.url} alt={item.name} className="aspect-square w-full object-cover" loading="lazy" />
                      {chosen && (
                        <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-black px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          <Check size={10} />
                          {mode === "gallery" ? (isLeft && isRight ? "L+R" : isLeft ? "L" : "R") : "Aktiv"}
                        </span>
                      )}
                      <div className="truncate bg-white px-2 py-1 text-[10px] text-neutral-600">{item.name}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t bg-neutral-50 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded border px-3.5 py-1.5 text-sm">
            Abbrechen
          </button>
          <button type="button" onClick={submit} className="rounded bg-black px-4 py-1.5 text-sm font-medium text-white hover:opacity-90">
            In Artikel einfügen
          </button>
        </div>
      </div>
    </div>
  );
}
