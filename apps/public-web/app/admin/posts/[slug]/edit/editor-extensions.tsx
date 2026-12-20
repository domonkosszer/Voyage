"use client";

import { Extension, Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import type { DividerVariant, ImageSize, ParagraphTone, TextAlign } from "@/lib/article-format";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    articleAlign: {
      setArticleAlign: (align: TextAlign) => ReturnType;
    };
    paragraphTone: {
      setParagraphTone: (tone: ParagraphTone) => ReturnType;
    };
    statementBox: {
      toggleStatementBox: () => ReturnType;
    };
    editorialDivider: {
      insertEditorialDivider: (variant: DividerVariant) => ReturnType;
    };
    articleImage: {
      insertArticleImage: (attrs: { src: string; size?: ImageSize; caption?: string }) => ReturnType;
    };
    articleGallery: {
      insertArticleGallery: (attrs: { leftSrc: string; rightSrc: string; caption?: string }) => ReturnType;
    };
  }
}

const ALIGNABLE_TYPES = ["paragraph", "heading", "blockquote", "statementBox", "bulletList", "orderedList"];

export const ArticleAlign = Extension.create({
  name: "articleAlign",

  addGlobalAttributes() {
    return [
      {
        types: ALIGNABLE_TYPES,
        attributes: {
          textAlign: {
            default: "left",
            parseHTML: (element) => (element.style.textAlign as TextAlign) || "left",
            renderHTML: (attributes) => {
              const align = attributes.textAlign as TextAlign | undefined;
              if (!align || align === "left") return {};
              return { style: `text-align: ${align}` };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setArticleAlign:
        (align: TextAlign) =>
        ({ commands }) => {
          return ALIGNABLE_TYPES.some((type) => commands.updateAttributes(type, { textAlign: align }));
        },
    };
  },
});

export const ParagraphToneExt = Extension.create({
  name: "paragraphTone",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph"],
        attributes: {
          tone: {
            default: "normal",
            parseHTML: (element) => (element.getAttribute("data-tone") as ParagraphTone) || "normal",
            renderHTML: (attributes) => {
              const tone = attributes.tone as ParagraphTone | undefined;
              if (!tone || tone === "normal") return {};
              return { "data-tone": tone };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setParagraphTone:
        (tone: ParagraphTone) =>
        ({ commands }) => {
          return commands.updateAttributes("paragraph", { tone });
        },
    };
  },
});

export const StatementBox = Node.create({
  name: "statementBox",
  group: "block",
  content: "paragraph+",
  defining: true,

  parseHTML() {
    return [{ tag: "aside.voyage-statement-box" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { class: "voyage-statement-box" }), 0];
  },

  addCommands() {
    return {
      toggleStatementBox:
        () =>
        ({ commands }) => {
          return commands.toggleWrap(this.name);
        },
    };
  },
});

export const EditorialDivider = Node.create({
  name: "editorialDivider",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      variant: {
        default: "line",
      },
    };
  },

  parseHTML() {
    return [
      { tag: "hr.voyage-divider--line", attrs: { variant: "line" } },
      { tag: "div.voyage-divider--marks", attrs: { variant: "marks" } },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    if (HTMLAttributes.variant === "marks") {
      return ["div", { class: "voyage-divider--marks", contenteditable: "false" }, "///"];
    }
    return ["hr", { class: "voyage-divider--line" }];
  },

  addCommands() {
    return {
      insertEditorialDivider:
        (variant: DividerVariant) =>
        ({ commands }) => {
          return commands.insertContent([
            { type: this.name, attrs: { variant } },
            { type: "paragraph" },
          ]);
        },
    };
  },
});

function ArticleImageView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const src = String(node.attrs.src || "");
  const size = (node.attrs.size === "wide" ? "wide" : "normal") as ImageSize;
  const caption = String(node.attrs.caption || "");

  return (
    <NodeViewWrapper className={`voyage-editor-media ${selected ? "is-selected" : ""}`} contentEditable={false}>
      <div className="voyage-editor-media__bar">
        <span className="voyage-editor-media__tag">
          Einzelbild ({size === "wide" ? "Breit" : "Normal"})
        </span>
        <div className="voyage-editor-media__actions">
          <button
            type="button"
            className={size === "normal" ? "is-active" : ""}
            onClick={() => updateAttributes({ size: "normal" })}
          >
            Normal
          </button>
          <button
            type="button"
            className={size === "wide" ? "is-active" : ""}
            onClick={() => updateAttributes({ size: "wide" })}
          >
            Breit
          </button>
          <button type="button" className="is-danger" onClick={deleteNode}>
            Entfernen
          </button>
        </div>
      </div>
      <figure className={`voyage-editor-figure ${size === "wide" ? "is-wide" : ""}`}>
        <img src={src} alt={caption || "Artikelbild"} />
      </figure>
      <input
        type="text"
        value={caption}
        placeholder="Optionale Bildunterschrift..."
        onChange={(e) => updateAttributes({ caption: e.target.value })}
        className="voyage-editor-media__caption"
      />
    </NodeViewWrapper>
  );
}

export const ArticleImage = Node.create({
  name: "articleImage",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      src: { default: "" },
      size: { default: "normal" },
      caption: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "figure[data-article-image]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["figure", mergeAttributes(HTMLAttributes, { "data-article-image": "true" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ArticleImageView);
  },

  addCommands() {
    return {
      insertArticleImage:
        (attrs) =>
        ({ commands }) => {
          return commands.insertContent([
            {
              type: this.name,
              attrs: { src: attrs.src, size: attrs.size || "normal", caption: attrs.caption || "" },
            },
            { type: "paragraph" },
          ]);
        },
    };
  },
});

function ArticleGalleryView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const leftSrc = String(node.attrs.leftSrc || "");
  const rightSrc = String(node.attrs.rightSrc || "");
  const caption = String(node.attrs.caption || "");

  return (
    <NodeViewWrapper className={`voyage-editor-media ${selected ? "is-selected" : ""}`} contentEditable={false}>
      <div className="voyage-editor-media__bar">
        <span className="voyage-editor-media__tag">2-Bilder-Doppelbild</span>
        <div className="voyage-editor-media__actions">
          <button
            type="button"
            onClick={() => updateAttributes({ leftSrc: rightSrc, rightSrc: leftSrc })}
          >
            Tauschen
          </button>
          <button type="button" className="is-danger" onClick={deleteNode}>
            Entfernen
          </button>
        </div>
      </div>
      <div className="voyage-editor-gallery-grid">
        <img src={leftSrc} alt="Linkes Bild" />
        <img src={rightSrc} alt="Rechtes Bild" />
      </div>
      <input
        type="text"
        value={caption}
        placeholder="Optionale Bildunterschrift für beide Bilder..."
        onChange={(e) => updateAttributes({ caption: e.target.value })}
        className="voyage-editor-media__caption"
      />
    </NodeViewWrapper>
  );
}

export const ArticleGallery = Node.create({
  name: "articleGallery",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      leftSrc: { default: "" },
      rightSrc: { default: "" },
      caption: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "figure[data-article-gallery]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["figure", mergeAttributes(HTMLAttributes, { "data-article-gallery": "true" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ArticleGalleryView);
  },

  addCommands() {
    return {
      insertArticleGallery:
        (attrs) =>
        ({ commands }) => {
          return commands.insertContent([
            {
              type: this.name,
              attrs: { leftSrc: attrs.leftSrc, rightSrc: attrs.rightSrc, caption: attrs.caption || "" },
            },
            { type: "paragraph" },
          ]);
        },
    };
  },
});
