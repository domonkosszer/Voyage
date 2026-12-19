"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import "./visual-editor.css";
import { safeArticleUrl } from "./article-url";

export default function VisualEditor({ content, onChange }: { content: string; onChange: (value: string) => void }) {
  const editor = useEditor({
    immediatelyRender: false,
    content,
    contentType: "markdown",
    extensions: [
      StarterKit.configure({
        link: {
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
          isAllowedUri: url => safeArticleUrl(url),
          HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow" },
        },
      }),
      Markdown,
    ],
    editorProps: {
      attributes: { class: "voyage-visual-content article-body min-h-80 p-5 focus:outline-none", "aria-label": "Article body, visual editor", role: "textbox", "aria-multiline": "true" },
      // Never interpret clipboard HTML (including embedded scripts, images or event handlers).
      handlePaste(view, event) {
        event.preventDefault();
        const text = event.clipboardData?.getData("text/plain") ?? "";
        if (text) view.dispatch(view.state.tr.insertText(text));
        return true;
      },
      // Prevent a rich HTML drag/drop from bypassing the plain-text paste rule.
      handleDrop() { return true; },
    },
    onUpdate: ({ editor: updated }) => onChange(updated.getMarkdown()),
  });

  const action = (label: string, active: boolean, enabled: boolean, run: () => void) =>
    <button key={label} type="button" aria-label={label} aria-pressed={active} disabled={!enabled} onClick={run} className="rounded border px-3 py-1 disabled:opacity-40 aria-pressed:bg-neutral-800 aria-pressed:text-white">{label}</button>;

  return <div className="rounded border" aria-label="Visual article editor">
    <div role="toolbar" aria-label="Article formatting" className="flex flex-wrap gap-2 border-b p-2">
      {action("Bold", !!editor?.isActive("bold"), !!editor?.can().chain().focus().toggleBold().run(), () => editor?.chain().focus().toggleBold().run())}
      {action("Italic", !!editor?.isActive("italic"), !!editor?.can().chain().focus().toggleItalic().run(), () => editor?.chain().focus().toggleItalic().run())}
      {action("Heading", !!editor?.isActive("heading", { level: 2 }), !!editor?.can().chain().focus().toggleHeading({ level: 2 }).run(), () => editor?.chain().focus().toggleHeading({ level: 2 }).run())}
      {action("Bullet list", !!editor?.isActive("bulletList"), !!editor?.can().chain().focus().toggleBulletList().run(), () => editor?.chain().focus().toggleBulletList().run())}
      {action("Numbered list", !!editor?.isActive("orderedList"), !!editor?.can().chain().focus().toggleOrderedList().run(), () => editor?.chain().focus().toggleOrderedList().run())}
      {action("Link", !!editor?.isActive("link"), !!editor, () => {
        if (!editor) return;
        const current = editor.getAttributes("link").href as string | undefined;
        const url = window.prompt("Enter an HTTPS, HTTP, email or site link (leave blank to remove)", current || "https://");
        if (url === null) return;
        if (!url.trim()) { editor.chain().focus().unsetLink().run(); return; }
        if (!safeArticleUrl(url.trim())) { window.alert("Use an HTTP(S), email, or relative site link."); return; }
        editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
      })}
    </div>
    <EditorContent editor={editor} />
  </div>;
}
