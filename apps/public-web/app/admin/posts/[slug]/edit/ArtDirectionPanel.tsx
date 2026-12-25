"use client";

import { useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Image as ImageIcon,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { VOYAGE_AI_DIRECTOR_PROMPT } from "@/lib/article-ai-prompt";
import {
  DEFAULT_ARTICLE_DESIGN,
  EDITORIAL_ACCENTS,
  EDITORIAL_TEMPLATES,
  parseVoyageIssueImport,
  type ArticleDesign,
  type EditorialHeroStyle,
  type VoyageIssueImport,
} from "@/lib/article-design";
import { MediaPickerModal } from "./MediaPickerModal";

export function ArtDirectionPanel({
  design,
  onChange,
  onImportIssue,
  onExportIssue,
}: {
  design: ArticleDesign;
  onChange: (next: ArticleDesign) => void;
  onImportIssue: (imported: VoyageIssueImport) => void;
  onExportIssue: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [mediaTarget, setMediaTarget] = useState<"hero" | "side" | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [importStatus, setImportStatus] = useState("");
  const [promptCopied, setPromptCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(VOYAGE_AI_DIRECTOR_PROMPT);
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 2200);
    } catch {
      setImportStatus("Clipboard-Zugriff blockiert – bitte Prompt manuell kopieren.");
    }
  };

  const update = (patch: Partial<ArticleDesign>) => {
    onChange({ ...design, ...patch });
  };

  const updateHero = (patch: Partial<ArticleDesign["hero"]>) => {
    onChange({ ...design, hero: { ...design.hero, ...patch } });
  };

  const updateSideVisual = (patch: Partial<NonNullable<ArticleDesign["sideVisual"]>>) => {
    const next = {
      src: design.sideVisual?.src || "",
      label: design.sideVisual?.label,
      caption: design.sideVisual?.caption,
      ...patch,
    };
    onChange({
      ...design,
      sideVisual: next.src.trim() ? next : undefined,
    });
  };

  const updateSignoff = (patch: Partial<NonNullable<ArticleDesign["signoff"]>>) => {
    const next = {
      lead: design.signoff?.lead || "",
      headline: design.signoff?.headline || "",
      signature: design.signoff?.signature || "",
      ...patch,
    };
    const hasAny = Boolean(next.lead.trim() || next.headline.trim() || next.signature.trim());
    onChange({
      ...design,
      signoff: hasAny
        ? {
            ...(next.lead.trim() ? { lead: next.lead } : {}),
            ...(next.headline.trim() ? { headline: next.headline } : {}),
            ...(next.signature.trim() ? { signature: next.signature } : {}),
          }
        : undefined,
    });
  };

  const telemetry = design.telemetry ?? [];

  const setTelemetryRow = (index: number, key: "label" | "value", val: string) => {
    const next = telemetry.map((item, idx) => (idx === index ? { ...item, [key]: val } : item));
    update({ telemetry: next });
  };

  const addTelemetryRow = () => {
    if (telemetry.length >= 6) return;
    update({ telemetry: [...telemetry, { label: "Metric", value: "00" }] });
  };

  const removeTelemetryRow = (index: number) => {
    const next = telemetry.filter((_, idx) => idx !== index);
    update({ telemetry: next.length ? next : undefined });
  };

  const handleImportString = (raw: string) => {
    try {
      const parsed = parseVoyageIssueImport(raw);
      onImportIssue(parsed);
      setImportStatus("Issue JSON erfolgreich importiert – prüfe die Live Preview & klicke auf Save.");
      setPasteOpen(false);
      setPasteText("");
    } catch (e) {
      setImportStatus(`Import fehlgeschlagen: ${(e as Error).message}`);
    }
  };

  return (
    <section
      aria-label="VOYAGE Art Direction"
      className="rounded-xl border border-neutral-200 bg-white shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-[#f6f7f9] px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-2 text-left text-sm font-semibold text-[#1b1f24]"
        >
          <Palette size={15} />
          <span>Art Direction (`design.json`)</span>
          <span className="rounded bg-neutral-200 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-neutral-700">
            {design.template} · {design.paper}
          </span>
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {/* AI Workflow: Import / Export Issue JSON */}
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              handleImportString(text);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            title="Fertigen Art-Director-Prompt für ChatGPT/Claude/Agents in die Zwischenablage kopieren"
          >
            {promptCopied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
            {promptCopied ? "Prompt kopiert!" : "Copy AI Prompt"}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            title="AI-generierte .json oder design.json Datei hochladen"
          >
            <Upload size={12} /> Import JSON
          </button>
          <button
            type="button"
            onClick={() => setPasteOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            title="JSON direkt aus dem AI-Chat einfügen"
          >
            <Sparkles size={12} /> Paste AI JSON
          </button>
          <button
            type="button"
            onClick={onExportIssue}
            className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            title="Aktuellen Artikel + design.json als JSON exportieren"
          >
            <Download size={12} /> Export
          </button>
        </div>
      </div>

      {importStatus && (
        <p role="status" className="border-b border-neutral-200 bg-blue-50/70 px-4 py-2 text-xs text-neutral-800">
          {importStatus}
        </p>
      )}

      {pasteOpen && (
        <div className="space-y-2 border-b border-neutral-200 bg-neutral-50 p-4">
          <label className="block text-xs font-semibold text-neutral-700">
            VOYAGE Issue JSON oder design.json einfügen
          </label>
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder='{"design": {"template": "split", "paper": "dark", "accent": "cobalt"}, "content": "..."}'
            className="w-full rounded border border-neutral-300 bg-white p-2 font-mono text-xs"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleImportString(pasteText)}
              className="rounded bg-black px-3 py-1.5 text-xs font-medium text-white"
            >
              Anwenden
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="rounded border border-neutral-300 bg-white px-3 py-1.5 text-xs"
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {open && (
        <div className="space-y-5 p-4">
          {/* 1. Archetype Templates */}
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              1. Editorial Archetyp
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {EDITORIAL_TEMPLATES.map((tpl) => {
                const active = design.template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => update({ template: tpl.id })}
                    className={`rounded-lg border p-2.5 text-left transition ${
                      active
                        ? "border-black bg-black text-white"
                        : "border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400"
                    }`}
                  >
                    <div className="text-xs font-semibold">{tpl.name}</div>
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        active ? "text-neutral-300" : "text-neutral-500"
                      }`}
                    >
                      {tpl.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Paper, Typography & Accent Swatches */}
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                2. Default Paper (per Stern invertierbar)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["light", "Light Paper"],
                    ["dark", "Dark Obsidian"],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={design.paper === val}
                    onClick={() => update({ paper: val })}
                    className={`rounded-md border px-2.5 py-2 text-xs font-medium ${
                      design.paper === val
                        ? "border-black bg-black text-white"
                        : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Default Schrift (im Aa-Menü änderbar)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["serif", "Editorial Serif"],
                    ["sans", "Grotesque Sans"],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={design.font === val}
                    onClick={() => update({ font: val })}
                    className={`rounded-md border px-2.5 py-2 text-xs font-medium ${
                      design.font === val
                        ? "border-black bg-black text-white"
                        : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                VOYAGE Akzent-Palette
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {EDITORIAL_ACCENTS.map((acc) => {
                  const active = design.accent === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => update({ accent: acc.id })}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium ${
                        active
                          ? "border-black bg-neutral-900 text-white"
                          : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50"
                      }`}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-black/20"
                        style={{ backgroundColor: acc.swatch }}
                      />
                      <span className="truncate">{acc.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Hero, Issue Label & Stamp */}
          <div className="grid gap-4 border-t border-neutral-100 pt-4 md:grid-cols-3">
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                3. Hero-Stil
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ["masthead", "Masthead"],
                    ["fullbleed", "Full-Bleed"],
                    ["minimal", "Minimal"],
                  ] as const satisfies readonly [EditorialHeroStyle, string][]
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={design.hero.style === val}
                    onClick={() => updateHero({ style: val })}
                    className={`rounded-md border px-2 py-1.5 text-xs font-medium ${
                      design.hero.style === val
                        ? "border-black bg-black text-white"
                        : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="grid gap-1 text-xs font-medium text-neutral-700">
              Issue-Label (links in der Rail)
              <input
                type="text"
                value={design.issueLabel || ""}
                placeholder="z. B. Manifesto, Field notes, Essay"
                onChange={(e) => update({ issueLabel: e.target.value || undefined })}
                className="rounded border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </label>

            <div className="flex flex-col justify-end gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-800">
                <input
                  type="checkbox"
                  checked={Boolean(design.showStamp || design.template === "letter")}
                  disabled={design.template === "letter"}
                  onChange={(e) => update({ showStamp: e.target.checked })}
                />
                <span>Klickbarer VOYAGE Issue-Stempel</span>
              </label>
              {design.hero.style === "fullbleed" && (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-800">
                  <input
                    type="checkbox"
                    checked={Boolean(design.hero.tornEdge)}
                    onChange={(e) => updateHero({ tornEdge: e.target.checked })}
                  />
                  <span>Gerissene Papierkante (wie VOYAGE-001)</span>
                </label>
              )}
            </div>
          </div>

          {/* Full-Bleed Hero Image Config */}
          {design.hero.style === "fullbleed" && (
            <div className="grid gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3 md:grid-cols-[1fr_auto_auto]">
              <input
                type="text"
                value={design.hero.image || ""}
                placeholder='Bild-URL oder "cover" für das Artikel-Cover'
                onChange={(e) => updateHero({ image: e.target.value || undefined })}
                className="rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => updateHero({ image: "cover" })}
                className="rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-neutral-100"
              >
                Cover nutzen
              </button>
              <button
                type="button"
                onClick={() => setMediaTarget("hero")}
                className="inline-flex items-center gap-1 rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-neutral-100"
              >
                <ImageIcon size={13} /> Media Library
              </button>
            </div>
          )}

          {/* Split Essay Sticky Visual Config */}
          {design.template === "split" && (
            <div className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                Sticky Split-Visual (rechte Spalte mit Crosshairs)
              </div>
              <div className="grid gap-2 md:grid-cols-[1fr_auto_auto]">
                <input
                  type="text"
                  value={design.sideVisual?.src || ""}
                  placeholder='Bild-URL oder "cover"'
                  onChange={(e) => updateSideVisual({ src: e.target.value })}
                  className="rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => updateSideVisual({ src: "cover" })}
                  className="rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-neutral-100"
                >
                  Cover nutzen
                </button>
                <button
                  type="button"
                  onClick={() => setMediaTarget("side")}
                  className="inline-flex items-center gap-1 rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-neutral-100"
                >
                  <ImageIcon size={13} /> Media Library
                </button>
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                <input
                  type="text"
                  value={design.sideVisual?.label || ""}
                  placeholder="Label (z. B. FIG. 01 / STUDY)"
                  onChange={(e) => updateSideVisual({ label: e.target.value || undefined })}
                  className="rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={design.sideVisual?.caption || ""}
                  placeholder="Kurze Bildunterschrift"
                  onChange={(e) => updateSideVisual({ caption: e.target.value || undefined })}
                  className="rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          {/* Preview Overlay Quote (shown on /blog before clicking Read story) */}
          <div className="border-t border-neutral-100 pt-4">
            <label className="grid gap-1 text-xs font-medium text-neutral-700">
              Preview-Quote (Zwischenseite auf /blog)
              <input
                type="text"
                value={design.previewQuote || ""}
                placeholder="Großes Zitat auf der /blog-Preview-Zwischenseite (leer = Excerpt, ohne Anführungszeichen)"
                onChange={(e) => update({ previewQuote: e.target.value || undefined })}
                className="rounded border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </label>
          </div>

          {/* 4. Optional Telemetry & Closing Sign-Off */}
          <div className="grid gap-4 border-t border-neutral-100 pt-4 md:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Telemetrie-Leiste (optional, z. B. Field Report)
                </span>
                <button
                  type="button"
                  onClick={addTelemetryRow}
                  className="inline-flex items-center gap-1 rounded border border-neutral-300 px-2 py-0.5 text-[11px] font-medium hover:bg-neutral-50"
                >
                  <Plus size={12} /> Wert
                </button>
              </div>
              {telemetry.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  Keine Kennzahlen – z. B. Distance: 22 KM, Elevation: +1300 M, Time: 03:15.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {telemetry.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
                      <input
                        type="text"
                        value={item.label}
                        placeholder="Label (z. B. Distance)"
                        onChange={(e) => setTelemetryRow(idx, "label", e.target.value)}
                        className="rounded border border-neutral-300 px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={item.value}
                        placeholder="Wert (z. B. 22 KM)"
                        onChange={(e) => setTelemetryRow(idx, "value", e.target.value)}
                        className="rounded border border-neutral-300 px-2 py-1 font-mono text-xs"
                      />
                      <button
                        type="button"
                        aria-label="Kennzahl entfernen"
                        onClick={() => removeTelemetryRow(idx)}
                        className="rounded border border-neutral-200 px-2 text-neutral-500 hover:border-red-300 hover:text-red-600"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Abschluss-Sign-Off (optional)
                </span>
                <button
                  type="button"
                  onClick={() => onChange(DEFAULT_ARTICLE_DESIGN)}
                  className="text-[11px] text-neutral-500 underline hover:text-black"
                >
                  Design zurücksetzen
                </button>
              </div>
              <input
                type="text"
                value={design.signoff?.lead || ""}
                placeholder="Abschluss-Lead (z. B. The world profits from your distraction.)"
                onChange={(e) => updateSignoff({ lead: e.target.value })}
                className="w-full rounded border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={design.signoff?.headline || ""}
                placeholder="Großes Abschluss-Statement"
                onChange={(e) => updateSignoff({ headline: e.target.value })}
                className="w-full rounded border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={design.signoff?.signature || ""}
                placeholder="Signatur (z. B. for the few.)"
                onChange={(e) => updateSignoff({ signature: e.target.value })}
                className="w-full rounded border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {mediaTarget && (
        <MediaPickerModal
          mode="single"
          onClose={() => setMediaTarget(null)}
          onInsert={(res) => {
            if (res.mode === "single") {
              if (mediaTarget === "hero") {
                updateHero({ image: res.src, ...(res.caption ? { caption: res.caption } : {}) });
              } else {
                updateSideVisual({ src: res.src, ...(res.caption ? { caption: res.caption } : {}) });
              }
            }
            setMediaTarget(null);
          }}
        />
      )}
    </section>
  );
}
