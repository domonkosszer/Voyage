"use client";

import { useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Circle,
  Columns2,
  Hash,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Sparkles,
  Square,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import "./visual-editor.css";
import { safeArticleUrl } from "./article-url";
import {
  ArticleAlign,
  ArticleGallery,
  ArticleImage,
  ArticleStat,
  BulletListStyle,
  EditorialDivider,
  InkCircleMark,
  ManifestoBand,
  ParagraphToneExt,
  StatementBox,
} from "./editor-extensions";
import { MediaPickerModal } from "./MediaPickerModal";
import {
  markdownToTiptapDoc,
  tiptapDocToMarkdown,
  type ParagraphTone,
  type TextAlign,
  type TiptapNode,
} from "@/lib/article-format";

export default function VisualEditor({ content, onChange }: { content: string; onChange: (value: string) => void }) {
  const [mediaModal, setMediaModal] = useState<"single" | "gallery" | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    content: markdownToTiptapDoc(content),
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
          isAllowedUri: (url) => safeArticleUrl(url),
          HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow" },
        },
      }),
      ArticleAlign,
      ParagraphToneExt,
      InkCircleMark,
      BulletListStyle,
      StatementBox,
      ManifestoBand,
      ArticleStat,
      EditorialDivider,
      ArticleImage,
      ArticleGallery,
    ],
    editorProps: {
      attributes: {
        class: "voyage-visual-content article-body focus:outline-none",
        "aria-label": "Article body, visual editor",
        role: "textbox",
        "aria-multiline": "true",
      },
      // Never interpret clipboard HTML; preserve multi-line breaks cleanly as paragraphs.
      handlePaste(view, event) {
        event.preventDefault();
        const raw = event.clipboardData?.getData("text/plain") ?? "";
        if (!raw) return true;
        const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
        const lines = normalized.split("\n");
        if (lines.length === 1) {
          view.dispatch(view.state.tr.insertText(lines[0]));
          return true;
        }
        const { schema } = view.state;
        const paraNodes = lines.map((line) =>
          line ? schema.nodes.paragraph.create(null, schema.text(line)) : schema.nodes.paragraph.create()
        );
        const tr = view.state.tr.replaceSelectionWith(paraNodes[0]);
        let pos = tr.selection.to;
        for (let idx = 1; idx < paraNodes.length; idx++) {
          tr.insert(pos, paraNodes[idx]);
          pos += paraNodes[idx].nodeSize;
        }
        view.dispatch(tr.scrollIntoView());
        return true;
      },
      handleDrop() {
        return true;
      },
    },
    onUpdate: ({ editor: updated }) => {
      onChange(tiptapDocToMarkdown(updated.getJSON() as TiptapNode));
    },
  });

  const currentAlign = (): TextAlign => {
    if (!editor) return "left";
    for (const type of ["paragraph", "heading", "blockquote", "statementBox", "manifestoBand", "bulletList", "orderedList"]) {
      const a = editor.getAttributes(type).textAlign;
      if (a === "center" || a === "right") return a;
    }
    return "left";
  };

  const currentTone = (): ParagraphTone => {
    if (!editor) return "normal";
    const t = editor.getAttributes("paragraph").tone;
    return t === "lead" || t === "note" ? t : "normal";
  };

  const btn = (
    key: string,
    title: string,
    active: boolean,
    disabled: boolean,
    run: () => void,
    children: React.ReactNode
  ) => (
    <button
      key={key}
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={run}
      className="voyage-tb-btn"
    >
      {children}
    </button>
  );

  const align = currentAlign();
  const tone = currentTone();

  return (
    <div className="voyage-editor-shell" aria-label="Visual article editor">
      {/* Grouped, self-explanatory toolbar */}
      <div role="toolbar" aria-label="Article formatting" className="voyage-editor-toolbar">
        {/* Group 1: Inline formatting */}
        <div className="voyage-tb-group">
          <span className="voyage-tb-label">Text</span>
          <div className="voyage-tb-row">
            {btn("bold", "Fett (Bold)", !!editor?.isActive("bold"), !editor?.can().chain().focus().toggleBold().run(), () => editor?.chain().focus().toggleBold().run(), <Bold size={15} />)}
            {btn("italic", "Kursiv (Italic)", !!editor?.isActive("italic"), !editor?.can().chain().focus().toggleItalic().run(), () => editor?.chain().focus().toggleItalic().run(), <Italic size={15} />)}
            {btn("underline", "Unterstrichen (Underline)", !!editor?.isActive("underline"), !editor?.can().chain().focus().toggleUnderline().run(), () => editor?.chain().focus().toggleUnderline().run(), <UnderlineIcon size={15} />)}
            {btn("strike", "Durchgestrichen", !!editor?.isActive("strike"), !editor?.can().chain().focus().toggleStrike().run(), () => editor?.chain().focus().toggleStrike().run(), <Strikethrough size={15} />)}
            {btn("ink-circle", "VOYAGE Blauer Ink-Circle Marker ((wort))", !!editor?.isActive("inkCircle"), !editor, () => editor?.chain().focus().toggleInkCircle().run(), (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#193bff]"><Circle size={13} /> Kreis</span>
            ))}
            {btn("link", "Link setzen / bearbeiten", !!editor?.isActive("link"), !editor, () => {
              if (!editor) return;
              const current = editor.getAttributes("link").href as string | undefined;
              const url = window.prompt("Link eingeben (https://..., mailto:..., oder /pfad; leer lassen zum Entfernen)", current || "https://");
              if (url === null) return;
              if (!url.trim()) {
                editor.chain().focus().unsetLink().run();
                return;
              }
              if (!safeArticleUrl(url.trim())) {
                window.alert("Bitte einen gültigen HTTP(S)-, E-Mail- oder internen Link verwenden.");
                return;
              }
              editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
            }, <Link2 size={15} />)}
          </div>
        </div>

        {/* Group 2: Headings */}
        <div className="voyage-tb-group">
          <span className="voyage-tb-label">Überschrift</span>
          <div className="voyage-tb-row">
            {([1, 2, 3] as const).map((level) =>
              btn(
                `h${level}`,
                `Überschrift H${level}`,
                !!editor?.isActive("heading", { level }),
                !editor?.can().chain().focus().toggleHeading({ level }).run(),
                () => editor?.chain().focus().toggleHeading({ level }).run(),
                <span className="text-xs font-bold">H{level}</span>
              )
            )}
          </div>
        </div>

        {/* Group 3: Alignment */}
        <div className="voyage-tb-group">
          <span className="voyage-tb-label">Ausrichtung</span>
          <div className="voyage-tb-row">
            {btn("align-left", "Linksbündig", align === "left", !editor, () => editor?.chain().focus().setArticleAlign("left").run(), <AlignLeft size={15} />)}
            {btn("align-center", "Zentriert", align === "center", !editor, () => editor?.chain().focus().setArticleAlign("center").run(), <AlignCenter size={15} />)}
            {btn("align-right", "Rechtsbündig", align === "right", !editor, () => editor?.chain().focus().setArticleAlign("right").run(), <AlignRight size={15} />)}
          </div>
        </div>

        {/* Group 4: Paragraph Tone */}
        <div className="voyage-tb-group">
          <span className="voyage-tb-label">Absatz-Stil</span>
          <div className="voyage-tb-row">
            {btn("tone-normal", "Normaler Fließtext", tone === "normal" && !!editor?.isActive("paragraph"), !editor, () => editor?.chain().focus().setParagraphTone("normal").run(), <span className="text-xs">Normal</span>)}
            {btn("tone-lead", "Lead-Text (größerer Einstieg)", tone === "lead", !editor, () => editor?.chain().focus().setParagraphTone("lead").run(), <span className="text-xs">Lead</span>)}
            {btn("tone-note", "Note / Caption (klein & dezent)", tone === "note", !editor, () => editor?.chain().focus().setParagraphTone("note").run(), <span className="text-xs">Note</span>)}
          </div>
        </div>

        {/* Group 5: Editorial Blocks & Lists */}
        <div className="voyage-tb-group">
          <span className="voyage-tb-label">Bausteine</span>
          <div className="voyage-tb-row">
            {btn("ul", "Aufzählungsliste", !!editor?.isActive("bulletList") && editor?.getAttributes("bulletList").listStyle !== "sequence", !editor, () => editor?.chain().focus().toggleBulletList().run(), <List size={15} />)}
            {btn("seq", "✳ Flow-Liste (inline mit VOYAGE Stern getrennt)", !!editor?.isActive("bulletList") && editor?.getAttributes("bulletList").listStyle === "sequence", !editor, () => editor?.chain().focus().toggleSequenceList().run(), (
              <span className="text-xs font-semibold">✳ Flow</span>
            ))}
            {btn("ol", "Nummerierte Liste", !!editor?.isActive("orderedList"), !editor, () => editor?.chain().focus().toggleOrderedList().run(), <ListOrdered size={15} />)}
            {btn("quote", "Editorial Pull-Quote (großes Zitat in Georgia kursiv)", !!editor?.isActive("blockquote"), !editor, () => editor?.chain().focus().toggleBlockquote().run(), (
              <span className="inline-flex items-center gap-1 text-xs"><Quote size={13} /> Zitat</span>
            ))}
            {btn("statement", "Statement-Box (invertierter Block)", !!editor?.isActive("statementBox"), !editor, () => editor?.chain().focus().toggleStatementBox().run(), (
              <span className="inline-flex items-center gap-1 text-xs"><Square size={12} fill="currentColor" /> Statement</span>
            ))}
            {btn("manifesto", "Full-Bleed Manifesto-Band (erste Zeile = Riesen-Headline)", !!editor?.isActive("manifestoBand"), !editor, () => editor?.chain().focus().toggleManifestoBand().run(), (
              <span className="inline-flex items-center gap-1 text-xs"><Sparkles size={12} /> Manifesto</span>
            ))}
            {btn("stat", "Big Stat / Clock Callout (z. B. 03:15)", false, !editor, () => editor?.chain().focus().insertArticleStat().run(), (
              <span className="inline-flex items-center gap-1 text-xs"><Hash size={12} /> Stat</span>
            ))}
            {btn("div-line", "Trennlinie einfügen", false, !editor, () => editor?.chain().focus().insertEditorialDivider("line").run(), (
              <span className="inline-flex items-center gap-1 text-xs"><Minus size={14} /> Linie</span>
            ))}
            {btn("div-marks", "Kapitel-Marker (///) einfügen", false, !editor, () => editor?.chain().focus().insertEditorialDivider("marks").run(), (
              <span className="text-xs font-bold tracking-widest">{"///"}</span>
            ))}
          </div>
        </div>

        {/* Group 6: Media */}
        <div className="voyage-tb-group">
          <span className="voyage-tb-label">Bilder</span>
          <div className="voyage-tb-row">
            {btn("img-single", "Einzelbild einfügen (Normal oder Breit + Caption)", false, !editor, () => setMediaModal("single"), (
              <span className="inline-flex items-center gap-1 text-xs"><ImageIcon size={14} /> Bild</span>
            ))}
            {btn("img-gallery", "2 Bilder nebeneinander (Doppelbild + Caption)", false, !editor, () => setMediaModal("gallery"), (
              <span className="inline-flex items-center gap-1 text-xs"><Columns2 size={14} /> 2er-Bild</span>
            ))}
          </div>
        </div>

        {/* Group 7: History */}
        <div className="voyage-tb-group">
          <span className="voyage-tb-label">Verlauf</span>
          <div className="voyage-tb-row">
            {btn("undo", "Rückgängig (Cmd+Z)", false, !editor?.can().undo(), () => editor?.chain().focus().undo().run(), <Undo2 size={14} />)}
            {btn("redo", "Wiederholen (Cmd+Shift+Z)", false, !editor?.can().redo(), () => editor?.chain().focus().redo().run(), <Redo2 size={14} />)}
          </div>
        </div>
      </div>

      {/* 1:1 WYSIWYG Editorial Paper Canvas */}
      <div className="voyage-editor-paper">
        <div className="voyage-editor-paper__meta">
          <span>1:1 Artikel-Ansicht (Georgia, gleiche Breite &amp; Absätze wie live)</span>
          <span>Enter = 1:1 Absatz (2x Enter = 2 Absätze, 3x Enter = 3 Absätze)</span>
        </div>
        <div className="voyage-editor-canvas">
          <EditorContent editor={editor} />
        </div>
      </div>

      {mediaModal && (
        <MediaPickerModal
          mode={mediaModal}
          onClose={() => setMediaModal(null)}
          onInsert={(result) => {
            if (!editor) return;
            if (result.mode === "single") {
              editor.chain().focus().insertArticleImage({
                src: result.src,
                size: result.size,
                caption: result.caption,
              }).run();
            } else {
              editor.chain().focus().insertArticleGallery({
                leftSrc: result.leftSrc,
                rightSrc: result.rightSrc,
                caption: result.caption,
              }).run();
            }
            setMediaModal(null);
          }}
        />
      )}
    </div>
  );
}
