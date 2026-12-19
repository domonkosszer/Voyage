"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { safeArticleUrl } from "./article-url";

const VisualEditor = dynamic(() => import("./VisualEditor"), { ssr: false, loading: () => <p role="status">Loading visual editor…</p> });

// Validate the Markdown AST before persistence: no HTML/MDX, unsafe links or images.
// Validation applies to both visual and source mode, including previously saved posts.
function validateArticle(content: string): string | null {
  type Node = { type: string; url?: string; children?: Node[] };
  const root = unified().use(remarkParse).use(remarkGfm).parse(content) as Node;
  function check(node: Node): string | null {
    if (node.type === "html" || node.type.startsWith("mdx")) return "Remove raw HTML or MDX before saving. Only Markdown is supported.";
    if ((node.type === "link" || node.type === "image" || node.type === "definition") && (!node.url || !safeArticleUrl(node.url))) return "Remove unsafe links or image URLs before saving (use HTTP(S), email, or site-relative links).";
    for (const child of node.children ?? []) { const error = check(child); if (error) return error; }
    return null;
  }
  return check(root);
}

type Form = { title: string; excerpt: string; category: string; date: string; seoTitle: string; seoDescription: string; content: string; published: boolean };
const empty = (): Form => ({ title: "", excerpt: "", category: "", date: new Date().toISOString().slice(0,10), seoTitle: "", seoDescription: "", content: "", published: false });
export default function ClientEditor({ slug, canPublish, canDelete, defaultCategory = "" }: { slug?: string; canPublish: boolean; canDelete: boolean; defaultCategory?: string }) {
  const router = useRouter(); const [form, setForm] = useState<Form>(() => ({ ...empty(), category: defaultCategory }));
  const [cover, setCover] = useState<File | null>(null); const [image, setImage] = useState("");
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(!!slug);
  const [error, setError] = useState(""); const [mode, setMode] = useState<"visual" | "markdown" | "preview">("visual");
  const textarea = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (!slug) return; let active = true; fetch(`/api/blog/${encodeURIComponent(slug)}/save`, { cache: "no-store" }).then(async r => { if (!r.ok) throw new Error((await r.json()).error || "Cannot load post"); return r.json(); }).then(post => { if (active) { const { meta, content } = post; setForm({ title: meta.title, excerpt: meta.excerpt, category: meta.category, date: meta.date, seoTitle: meta.seoTitle, seoDescription: meta.seoDescription, published: meta.published, content }); setImage(meta.image ? `/api/blog/${slug}/cover` : ""); } }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [slug]);
  const change = (key: keyof Form, value: string | boolean) => setForm(f => ({ ...f, [key]: value }));
  const format = (before: string, after = before) => { const el = textarea.current; if (!el) return; const start = el.selectionStart, end = el.selectionEnd; change("content", form.content.slice(0,start) + before + (form.content.slice(start,end) || "text") + after + form.content.slice(end)); el.focus(); };
  async function save(published = form.published, submitted = false) {
    const validationError = validateArticle(form.content);
    if (validationError) { setError(validationError); return; }
    setBusy(true); setError("");
    try {
      if (!slug) {
        const fd = new FormData(); Object.entries({ ...form, published }).forEach(([k,v]) => fd.set(k, String(v)));
        if (cover) fd.set("cover", cover);
        const res = await fetch("/api/blog/create", { method: "POST", body: fd }); const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Creation failed");
        router.push(`/admin/posts/${data.slug}/edit`); router.refresh(); return;
      }
      const res = await fetch(`/api/blog/${encodeURIComponent(slug)}/save`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, published, ...(submitted ? { submitted: true } : {}) }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || "Save failed");
      if (cover) { const fd = new FormData(); fd.set("cover", cover); const upload = await fetch(`/api/blog/${encodeURIComponent(slug)}/save`, { method: "PUT", body: fd }); const result = await upload.json(); if (!upload.ok) throw new Error(result.error || "Cover upload failed"); setImage(`/api/blog/${slug}/cover?t=${Date.now()}`); setCover(null); }
      setForm(f => ({ ...f, published })); router.refresh(); setError("Saved successfully");
    } catch(e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function remove() { if (!slug || !confirm(`Permanently delete ${slug}?`)) return; setBusy(true); try { const res = await fetch(`/api/admin/posts/${encodeURIComponent(slug)}`, { method: "DELETE" }); if (!res.ok) throw new Error((await res.json()).error || "Delete failed"); router.push("/admin/posts"); router.refresh(); } catch(e) { setError((e as Error).message); setBusy(false); } }
  if (loading) return <p>Loading article…</p>;
  const input = (key: keyof Form, label: string, type = "text") => <label className="grid gap-1 text-sm font-medium">{label}<input className="rounded border p-2" type={type} value={String(form[key])} onChange={e => change(key,e.target.value)} /></label>;
  return <main className="mx-auto max-w-5xl space-y-5 p-6"><h1 className="text-2xl font-semibold">{slug ? `Edit: ${slug}` : "New article"}</h1>{error && <p role="status" className="rounded border p-2">{error}</p>}
    <div className="grid gap-4 md:grid-cols-2">{input("title","Title")}{input("date","Publish date","date")}{input("category","Category")}{input("seoTitle","SEO title")}</div>
    <label className="grid gap-1 text-sm font-medium">Excerpt<textarea className="rounded border p-2" rows={3} value={form.excerpt} onChange={e => change("excerpt",e.target.value)} /></label>
    <label className="grid gap-1 text-sm font-medium">SEO description<textarea className="rounded border p-2" rows={2} value={form.seoDescription} onChange={e => change("seoDescription",e.target.value)} /></label>
    <label className="grid gap-1 text-sm font-medium">Cover image (JPEG, PNG, WebP; max 5 MB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setCover(e.target.files?.[0] || null)} /></label>
    {(cover || image) && <img src={cover ? URL.createObjectURL(cover) : image} alt="Article cover preview" className="max-h-48 rounded object-cover" />}
    <div role="tablist" aria-label="Article editing mode" className="flex flex-wrap gap-2">{([ ["visual", "Visual editor"], ["markdown", "Markdown source"], ["preview", "Live preview"] ] as const).map(([value, label]) => <button role="tab" aria-selected={mode === value} type="button" key={value} className="rounded border px-3 py-1 aria-selected:bg-black aria-selected:text-white" onClick={() => setMode(value)}>{label}</button>)}</div>
    {mode === "visual" ? <VisualEditor content={form.content} onChange={value => change("content", value)} /> : mode === "preview" ? <article aria-label="Article preview" className="article-body min-h-80 rounded border p-5"><h1>{form.title}</h1><Markdown remarkPlugins={[remarkGfm]} skipHtml>{form.content}</Markdown></article> : <><div className="flex flex-wrap gap-2" role="toolbar" aria-label="Markdown shortcuts">{[["Bold","**","**"],["Italic","*","*"],["Heading","## ",""],["Link","[","](https://example.com)"],["List","- ",""]].map(([label,a,b]) => <button type="button" key={label} onClick={() => format(a,b)} className="rounded border px-3 py-1">{label}</button>)}</div><textarea ref={textarea} aria-label="Article body in Markdown" className="min-h-80 w-full rounded border p-3 font-mono" value={form.content} onChange={e => change("content",e.target.value)} /></>}
    <p className="text-sm text-neutral-600">Write visually, or switch to Markdown source for advanced formatting. Raw HTML, MDX and unsafe links cannot be saved. Preview shows the published Markdown rendering.</p>
    <div className="flex flex-wrap gap-3"><button disabled={busy} className="rounded bg-black px-4 py-2 text-white disabled:opacity-50" onClick={() => save()}>{busy ? "Saving…" : "Save"}</button>{canPublish && <button disabled={busy} className="rounded border px-4 py-2" onClick={() => save(!form.published)}>{form.published ? "Unpublish" : "Publish"}</button>}{!canPublish && slug && <button disabled={busy} className="rounded border px-4 py-2" onClick={() => save(false, true)}>Submit for review</button>}{slug && form.published && <a href={`/blog/${slug}`} target="_blank" rel="noreferrer" className="rounded border px-4 py-2">View public article</a>}{slug && canDelete && <button disabled={busy} onClick={remove} className="rounded border border-red-500 px-4 py-2 text-red-600">Delete</button>}</div>
  </main>;
}
