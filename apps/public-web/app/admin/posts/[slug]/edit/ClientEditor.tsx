"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { HelpCircle, ChevronDown, ChevronUp } from "lucide-react";
import { safeArticleUrl } from "./article-url";
import { validateArticleDirectives } from "@/lib/article-format";
import { ArticleContent } from "@/components/blog/ArticleContent";
import { FitTitle } from "@/components/blog/FitTitle";

const VisualEditor = dynamic(() => import("./VisualEditor"), {
  ssr: false,
  loading: () => <p role="status">Visual Editor wird geladen...</p>,
});

// Validate Markdown AST + Voyage layout directives before persistence: no raw HTML/MDX or unsafe URLs.
function validateArticle(content: string): string | null {
  const directiveError = validateArticleDirectives(content);
  if (directiveError) return directiveError;

  type Node = { type: string; url?: string; children?: Node[] };
  const root = unified().use(remarkParse).use(remarkGfm).parse(content) as Node;
  function check(node: Node): string | null {
    if (node.type === "html" || node.type.startsWith("mdx")) {
      return "Bitte kein rohes HTML oder MDX verwenden. Nutze die Layout-Bausteine in der Toolbar.";
    }
    if ((node.type === "link" || node.type === "image" || node.type === "definition") && (!node.url || !safeArticleUrl(node.url))) {
      return "Bitte unsichere Links oder Bild-URLs entfernen (nur HTTP(S), E-Mail oder relative Seiten-Links).";
    }
    for (const child of node.children ?? []) {
      const error = check(child);
      if (error) return error;
    }
    return null;
  }
  return check(root);
}

const LAYOUT_GUIDE_ITEMS = [
  {
    title: "Absätze & Leerzeilen (1:1)",
    desc: "Jedes Enter zählt exakt. 1x Enter = normaler Absatz, 2x Enter = 1 Leerzeile dazwischen, 3x Enter = 2 Leerzeilen. Genauso erscheint es später im fertigen Blogpost.",
  },
  {
    title: "Ausrichtung (Links / Mitte / Rechts)",
    desc: "Cursor in einen Absatz, eine Überschrift, Liste oder Box setzen und oben Links, Zentriert oder Rechts wählen.",
  },
  {
    title: "Text & Absatz-Stile",
    desc: "Fett, Kursiv, Unterstrichen, Durchgestrichen, Links sowie H1 / H2 / H3. Mit 'Lead' machst du einen großen Einstiegsabsatz, mit 'Note' einen kleinen dezenten Hinweis-Text.",
  },
  {
    title: "Zitat & Dark Statement-Box",
    desc: "'Zitat' erstellt ein großes Editorial Pull-Quote in Georgia kursiv (auch zentrierbar). 'Statement' baut eine dunkle VOYAGE-Box (#1b1f24) für starke Kernaussagen.",
  },
  {
    title: "Trennlinien & Kapitel-Marker",
    desc: "Mit 'Linie' setzt du eine feine horizontale Trennlinie, mit '///' einen editorialen Kapitel-Trenner mitten im Text.",
  },
  {
    title: "Einzelbilder & 2er-Doppelbild",
    desc: "Über 'Bild' oder '2er-Bild' wählst du Fotos aus der Media Library oder lädst direkt neue hoch. Bei Einzelbildern kannst du zwischen 'Normal' und 'Breit' wechseln und Captions schreiben.",
  },
] as const;

type Form = {
  title: string;
  excerpt: string;
  category: string;
  date: string;
  seoTitle: string;
  seoDescription: string;
  content: string;
  published: boolean;
};

const empty = (): Form => ({
  title: "",
  excerpt: "",
  category: "",
  date: new Date().toISOString().slice(0, 10),
  seoTitle: "",
  seoDescription: "",
  content: "",
  published: false,
});

export default function ClientEditor({
  slug,
  canPublish,
  canDelete,
  defaultCategory = "",
}: {
  slug?: string;
  canPublish: boolean;
  canDelete: boolean;
  defaultCategory?: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(() => ({ ...empty(), category: defaultCategory }));
  const [cover, setCover] = useState<File | null>(null);
  const [image, setImage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!slug);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"visual" | "markdown" | "preview">("visual");
  const [showGuide, setShowGuide] = useState(!slug);
  const textarea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`/api/blog/${encodeURIComponent(slug)}/save`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json()).error || "Cannot load post");
        return r.json();
      })
      .then((post) => {
        if (active) {
          const { meta, content } = post;
          setForm({
            title: meta.title,
            excerpt: meta.excerpt,
            category: meta.category,
            date: meta.date,
            seoTitle: meta.seoTitle,
            seoDescription: meta.seoDescription,
            published: meta.published,
            content,
          });
          setImage(meta.image ? `/api/blog/${slug}/cover` : "");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const change = (key: keyof Form, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }));

  const format = (before: string, after = before) => {
    const el = textarea.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    change(
      "content",
      form.content.slice(0, start) + before + (form.content.slice(start, end) || "text") + after + form.content.slice(end)
    );
    el.focus();
  };

  async function save(published = form.published, submitted = false) {
    const validationError = validateArticle(form.content);
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (!slug) {
        const fd = new FormData();
        Object.entries({ ...form, published }).forEach(([k, v]) => fd.set(k, String(v)));
        if (cover) fd.set("cover", cover);
        const res = await fetch("/api/blog/create", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Creation failed");
        router.push(`/admin/posts/${data.slug}/edit`);
        router.refresh();
        return;
      }
      const res = await fetch(`/api/blog/${encodeURIComponent(slug)}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, published, ...(submitted ? { submitted: true } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      if (cover) {
        const fd = new FormData();
        fd.set("cover", cover);
        const upload = await fetch(`/api/blog/${encodeURIComponent(slug)}/save`, { method: "PUT", body: fd });
        const result = await upload.json();
        if (!upload.ok) throw new Error(result.error || "Cover upload failed");
        setImage(`/api/blog/${slug}/cover?t=${Date.now()}`);
        setCover(null);
      }
      setForm((f) => ({ ...f, published }));
      router.refresh();
      setError("Saved successfully");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!slug || !confirm(`Permanently delete ${slug}?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/posts/${encodeURIComponent(slug)}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error || "Delete failed");
      router.push("/admin/posts");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if (loading) return <p>Loading article...</p>;

  const input = (key: keyof Form, label: string, type = "text") => (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      <input
        className="rounded border p-2"
        type={type}
        value={String(form[key])}
        onChange={(e) => change(key, e.target.value)}
      />
    </label>
  );

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{slug ? `Edit: ${slug}` : "New article"}</h1>
          <p className="text-xs text-neutral-500">
            Status: {form.published ? "Veröffentlicht (live auf /blog)" : "Draft (nur im Admin sichtbar)"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
        >
          <HelpCircle size={14} />
          <span>Layout- &amp; Formatierungs-Guide</span>
          {showGuide ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {error && (
        <p role="status" className="rounded border border-neutral-300 bg-neutral-50 p-2.5 text-sm">
          {error}
        </p>
      )}

      {/* Self-explanatory Layout Guide */}
      {showGuide && (
        <section
          aria-label="Layout- und Formatierungs-Guide"
          className="rounded-xl border border-neutral-200 bg-[#f6f7f9] p-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1b1f24]">
                Was du im Blog-Layout alles einstellen kannst
              </h2>
              <p className="text-xs text-neutral-500">
                Alles, was du im Visual Editor einstellst, erscheint 1:1 genauso im veröffentlichten Blogpost.
              </p>
            </div>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {LAYOUT_GUIDE_ITEMS.map((item) => (
              <div key={item.title} className="rounded-lg border border-neutral-200 bg-white p-3">
                <div className="text-xs font-semibold text-[#1b1f24]">{item.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Article metadata */}
      <div className="grid gap-4 md:grid-cols-2">
        {input("title", "Title")}
        {input("date", "Publish date", "date")}
        {input("category", "Category")}
        {input("seoTitle", "SEO title")}
      </div>
      <label className="grid gap-1 text-sm font-medium">
        Excerpt
        <textarea
          className="rounded border p-2"
          rows={3}
          value={form.excerpt}
          onChange={(e) => change("excerpt", e.target.value)}
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        SEO description
        <textarea
          className="rounded border p-2"
          rows={2}
          value={form.seoDescription}
          onChange={(e) => change("seoDescription", e.target.value)}
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Cover image (JPEG, PNG, WebP; max 5 MB)
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => setCover(e.target.files?.[0] || null)}
        />
      </label>
      {(cover || image) && (
        <img
          src={cover ? URL.createObjectURL(cover) : image}
          alt="Article cover preview"
          className="max-h-48 rounded object-cover"
        />
      )}

      {/* Editor mode switcher */}
      <div role="tablist" aria-label="Article editing mode" className="flex flex-wrap items-center gap-2">
        {(
          [
            ["visual", "Visual Editor (1:1)"],
            ["preview", "Live Preview"],
            ["markdown", "Markdown Source"],
          ] as const
        ).map(([value, label]) => (
          <button
            role="tab"
            aria-selected={mode === value}
            type="button"
            key={value}
            className="rounded-lg border px-3.5 py-1.5 text-sm font-medium aria-selected:border-black aria-selected:bg-black aria-selected:text-white"
            onClick={() => setMode(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "visual" ? (
        <VisualEditor content={form.content} onChange={(value) => change("content", value)} />
      ) : mode === "preview" ? (
        <div className="rounded-xl border border-neutral-200 bg-white px-6 py-10 shadow-sm">
          <article aria-label="Article preview" className="mx-auto max-w-3xl">
            <FitTitle
              title={form.title || "Ohne Titel"}
              maxDesktopPx={76}
              maxMobilePx={36}
              className="text-center font-bold leading-none tracking-tight"
            />
            <p className="mb-12 mt-4 text-center text-sm text-neutral-500">{form.date}</p>
            <ArticleContent content={form.content} />
          </article>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Markdown shortcuts">
            {(
              [
                ["Fett", "**", "**"],
                ["Kursiv", "*", "*"],
                ["Unterstrichen", "++", "++"],
                ["H2", "## ", ""],
                ["Zentriert", ":::center\n", "\n:::"],
                ["Rechts", ":::right\n", "\n:::"],
                ["Lead", ":::lead\n", "\n:::"],
                ["Note", ":::note\n", "\n:::"],
                ["Zitat", ":::quote center\n", "\n:::"],
                ["Statement", ":::statement center\n", "\n:::"],
                ["Leerzeile", "::space", ""],
                ["Marker ///", "::divider[marks]", ""],
              ] as const
            ).map(([label, a, b]) => (
              <button
                type="button"
                key={label}
                onClick={() => format(a, b)}
                className="rounded border px-2.5 py-1 text-xs font-medium hover:bg-neutral-100"
              >
                {label}
              </button>
            ))}
          </div>
          <textarea
            ref={textarea}
            aria-label="Article body in Markdown"
            className="min-h-96 w-full rounded-lg border p-3 font-mono text-sm"
            value={form.content}
            onChange={(e) => change("content", e.target.value)}
          />
        </div>
      )}

      <p className="text-xs text-neutral-500">
        Tipp: Im Visual Editor arbeiten, in der Live Preview 1:1 prüfen. Rohes HTML und unsichere Links werden aus Sicherheitsgründen automatisch blockiert.
      </p>

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        <button
          disabled={busy}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
          onClick={() => save()}
        >
          {busy ? "Saving..." : "Save"}
        </button>
        {canPublish && (
          <button
            disabled={busy}
            className="rounded border px-4 py-2"
            onClick={() => save(!form.published)}
          >
            {form.published ? "Unpublish" : "Publish"}
          </button>
        )}
        {!canPublish && slug && (
          <button
            disabled={busy}
            className="rounded border px-4 py-2"
            onClick={() => save(false, true)}
          >
            Submit for review
          </button>
        )}
        {slug && form.published && (
          <a
            href={`/blog/${slug}`}
            target="_blank"
            rel="noreferrer"
            className="rounded border px-4 py-2"
          >
            View public article
          </a>
        )}
        {slug && canDelete && (
          <button
            disabled={busy}
            onClick={remove}
            className="rounded border border-red-500 px-4 py-2 text-red-600"
          >
            Delete
          </button>
        )}
      </div>
    </main>
  );
}
