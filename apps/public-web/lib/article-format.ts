// Restrict editor and stored Markdown links/images to non-executable destinations.
export function safeArticleUrl(url: string): boolean {
  if (!url || url !== url.trim() || /[\u0000-\u001f\u007f\\<>]/.test(url)) return false;
  if (/\s/.test(url)) return false;
  if (/^https?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      return (parsed.protocol === "https:" || parsed.protocol === "http:") && !!parsed.hostname;
    } catch {
      return false;
    }
  }
  if (/^mailto:/i.test(url)) return /^mailto:[^\s@]+@[^\s@]+$/i.test(url);
  return /^(?:\/(?!\/)|\.\.?\/|#\S|[a-z0-9_-][^:]*)/i.test(url) && !/^[a-z][a-z0-9+.-]*:/i.test(url);
}

export type TextAlign = "left" | "center" | "right";
export type ParagraphTone = "normal" | "lead" | "note";
export type ImageSize = "small" | "normal" | "wide";
export type DividerVariant = "line" | "marks";

export type InlineRun =
  | { type: "text"; text: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; inkCircle?: boolean; href?: string };

export type ArticleBlock =
  | { type: "spacer" }
  | { type: "divider"; variant: DividerVariant }
  | { type: "paragraph"; align: TextAlign; tone: ParagraphTone; text: string }
  | { type: "heading"; level: 1 | 2 | 3; align: TextAlign; text: string }
  | { type: "quote"; align: TextAlign; lines: string[] }
  | { type: "statement"; align: TextAlign; lines: string[] }
  | { type: "manifesto"; align: TextAlign; lines: string[] }
  | { type: "sequenceList"; align: TextAlign; items: string[] }
  | { type: "stat"; value: string; label: string; detail: string }
  | { type: "bulletList"; align: TextAlign; items: string[] }
  | { type: "orderedList"; align: TextAlign; items: string[] }
  | { type: "image"; src: string; size: ImageSize; caption: string }
  | { type: "gallery"; leftSrc: string; rightSrc: string; caption: string };

export type TiptapMark = { type: string; attrs?: Record<string, unknown> };
export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  marks?: TiptapMark[];
  text?: string;
};

const ALIGN_SET = new Set<string>(["left", "center", "right"]);

function parseAlign(token?: string): TextAlign {
  return token && ALIGN_SET.has(token) ? (token as TextAlign) : "left";
}

function sanitizeCaption(raw: string): string {
  return raw.replace(/[\r\n]/g, " ").replace(/\]/g, "").trim().slice(0, 300);
}

function parseDirectiveProps(raw: string): string[] {
  return raw.split("|").map((part) => part.trim());
}

/**
 * Parse article Markdown (including safe Voyage editorial directives) into ordered blocks.
 * - Preserves 1, 2, 3+ consecutive empty lines (both explicit `::space` and extra blank newlines).
 * - Never interprets raw HTML.
 */
export function parseArticleBlocks(markdown: string): ArticleBlock[] {
  const normalized = markdown.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  const blocks: ArticleBlock[] = [];
  let i = 0;

  // Skip leading blank lines only before the very first content block
  while (i < lines.length && lines[i].trim() === "") i++;

  const parseInnerBlocks = (innerLines: string[], align: TextAlign, tone: ParagraphTone = "normal") => {
    let j = 0;
    while (j < innerLines.length) {
      const line = innerLines[j];
      const trimmed = line.trim();
      if (trimmed === "") {
        // Count consecutive empty lines inside a container
        let emptyCount = 0;
        while (j < innerLines.length && innerLines[j].trim() === "") {
          emptyCount++;
          j++;
        }
        // 1 empty line separates blocks; additional empty lines are explicit spacers
        for (let s = 1; s < emptyCount; s++) blocks.push({ type: "spacer" });
        continue;
      }
      if (trimmed === "::space") {
        blocks.push({ type: "spacer" });
        j++;
        continue;
      }
      const hMatch = /^(#{1,3})\s+(.*)$/.exec(trimmed);
      if (hMatch) {
        blocks.push({
          type: "heading",
          level: hMatch[1].length as 1 | 2 | 3,
          align,
          text: hMatch[2].trim(),
        });
        j++;
        continue;
      }
      if (/^[-*+]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (j < innerLines.length && /^[-*+]\s+/.test(innerLines[j].trim())) {
          items.push(innerLines[j].trim().replace(/^[-*+]\s+/, ""));
          j++;
        }
        blocks.push({ type: "bulletList", align, items });
        continue;
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = [];
        while (j < innerLines.length && /^\d+\.\s+/.test(innerLines[j].trim())) {
          items.push(innerLines[j].trim().replace(/^\d+\.\s+/, ""));
          j++;
        }
        blocks.push({ type: "orderedList", align, items });
        continue;
      }
      // Paragraph lines until blank line or structural marker
      const para: string[] = [];
      while (
        j < innerLines.length &&
        innerLines[j].trim() !== "" &&
        innerLines[j].trim() !== "::space" &&
        !/^#{1,3}\s+/.test(innerLines[j].trim()) &&
        !/^[-*+]\s+/.test(innerLines[j].trim()) &&
        !/^\d+\.\s+/.test(innerLines[j].trim())
      ) {
        para.push(innerLines[j].trimEnd());
        j++;
      }
      blocks.push({ type: "paragraph", align, tone, text: para.join("\n").trim() });
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === "") {
      let emptyCount = 0;
      while (i < lines.length && lines[i].trim() === "") {
        emptyCount++;
        i++;
      }
      // Don't emit trailing spacers at end of document
      if (i < lines.length && emptyCount >= 2) {
        // 1 blank line = normal paragraph break; each extra blank line = 1 explicit spacer
        for (let s = 1; s < emptyCount; s++) {
          blocks.push({ type: "spacer" });
        }
      }
      continue;
    }

    if (trimmed === "::space") {
      blocks.push({ type: "spacer" });
      i++;
      continue;
    }

    if (trimmed === "::divider" || trimmed === "---" || trimmed === "***") {
      blocks.push({ type: "divider", variant: "line" });
      i++;
      continue;
    }

    if (trimmed === "::divider[marks]") {
      blocks.push({ type: "divider", variant: "marks" });
      i++;
      continue;
    }

    const imgMatch = /^::image\[(.*)\]$/.exec(trimmed);
    if (imgMatch) {
      const parts = parseDirectiveProps(imgMatch[1]);
      const src = parts[0] || "";
      let size: ImageSize = "normal";
      let caption = "";
      for (const part of parts.slice(1)) {
        if (part.startsWith("size=")) {
          const val = part.slice(5).trim();
          if (val === "wide" || val === "normal" || val === "small") size = val;
        } else if (part.startsWith("caption=")) {
          caption = part.slice(8).trim();
        }
      }
      if (safeArticleUrl(src)) {
        blocks.push({ type: "image", src, size, caption });
      }
      i++;
      continue;
    }

    const galleryMatch = /^::gallery\[(.*)\]$/.exec(trimmed);
    if (galleryMatch) {
      const parts = parseDirectiveProps(galleryMatch[1]);
      const leftSrc = parts[0] || "";
      const rightSrc = parts[1] || "";
      let caption = "";
      for (const part of parts.slice(2)) {
        if (part.startsWith("caption=")) {
          caption = part.slice(8).trim();
        }
      }
      if (safeArticleUrl(leftSrc) && safeArticleUrl(rightSrc)) {
        blocks.push({ type: "gallery", leftSrc, rightSrc, caption });
      }
      i++;
      continue;
    }

    const statMatch = /^::stat\[(.*)\]$/.exec(trimmed);
    if (statMatch) {
      const parts = parseDirectiveProps(statMatch[1]);
      const value = sanitizeCaption(parts[0] || "").slice(0, 48);
      const label = sanitizeCaption(parts[1] || "").slice(0, 80);
      const detail = sanitizeCaption(parts[2] || "").slice(0, 140);
      if (value) {
        blocks.push({ type: "stat", value, label, detail });
      }
      i++;
      continue;
    }

    // Standard Markdown standalone image ![alt](url)
    const mdImgMatch = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(trimmed);
    if (mdImgMatch && safeArticleUrl(mdImgMatch[2])) {
      blocks.push({ type: "image", src: mdImgMatch[2], size: "normal", caption: mdImgMatch[1] });
      i++;
      continue;
    }

    // Fenced container directive: :::center, :::right, :::lead, :::note, :::quote, :::statement, :::manifesto, :::sequence
    const fenceMatch = /^:::(center|right|left|lead|note|quote|statement|manifesto|sequence)(?:\s+(left|center|right))?\s*$/.exec(trimmed);
    if (fenceMatch) {
      const kind = fenceMatch[1];
      const secondAlign = fenceMatch[2];
      i++;
      const inner: string[] = [];
      while (i < lines.length && lines[i].trim() !== ":::") {
        inner.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim() === ":::") i++;

      if (kind === "quote") {
        const qLines = inner.map((l) => l.replace(/^>\s?/, "").trimEnd());
        while (qLines.length > 1 && qLines[0] === "") qLines.shift();
        while (qLines.length > 1 && qLines[qLines.length - 1] === "") qLines.pop();
        blocks.push({ type: "quote", align: parseAlign(secondAlign), lines: qLines.length ? qLines : [""] });
      } else if (kind === "statement") {
        const sLines = inner.map((l) => l.trimEnd());
        while (sLines.length > 1 && sLines[0] === "") sLines.shift();
        while (sLines.length > 1 && sLines[sLines.length - 1] === "") sLines.pop();
        blocks.push({ type: "statement", align: parseAlign(secondAlign), lines: sLines.length ? sLines : [""] });
      } else if (kind === "manifesto") {
        const mLines = inner.map((l) => l.trimEnd());
        while (mLines.length > 1 && mLines[0] === "") mLines.shift();
        while (mLines.length > 1 && mLines[mLines.length - 1] === "") mLines.pop();
        blocks.push({ type: "manifesto", align: parseAlign(secondAlign), lines: mLines.length ? mLines : [""] });
      } else if (kind === "sequence") {
        const items = inner
          .map((l) => l.trim().replace(/^[-*+]\s+/, "").trim())
          .filter(Boolean);
        if (items.length > 0) {
          blocks.push({ type: "sequenceList", align: parseAlign(secondAlign), items });
        }
      } else if (kind === "lead" || kind === "note") {
        parseInnerBlocks(inner, parseAlign(secondAlign), kind);
      } else {
        parseInnerBlocks(inner, parseAlign(kind), "normal");
      }
      continue;
    }

    // Standard Markdown blockquote
    if (trimmed.startsWith(">")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", align: "left", lines: qLines });
      continue;
    }

    // Standard Markdown heading
    const headingMatch = /^(#{1,3})\s+(.*)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length as 1 | 2 | 3,
        align: "left",
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
        i++;
      }
      blocks.push({ type: "bulletList", align: "left", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "orderedList", align: "left", items });
      continue;
    }

    // Normal paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      lines[i].trim() !== "::space" &&
      lines[i].trim() !== "::divider" &&
      lines[i].trim() !== "::divider[marks]" &&
      lines[i].trim() !== "---" &&
      lines[i].trim() !== "***" &&
      !/^:::(center|right|left|lead|note|quote|statement|manifesto|sequence)(?:\s+(left|center|right))?\s*$/.test(lines[i].trim()) &&
      !/^::(image|gallery|stat)\[.*\]$/.test(lines[i].trim()) &&
      !/^!\[[^\]]*\]\([^)\s]+\)$/.test(lines[i].trim()) &&
      !/^#{1,3}\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trimEnd());
      i++;
    }
    blocks.push({ type: "paragraph", align: "left", tone: "normal", text: paraLines.join("\n").trim() });
  }

  return blocks;
}

/**
 * Parse inline Markdown formatting into Tiptap text nodes (bold, italic, underline ++x++, strike ~~x~~, links).
 */
export function parseInlineToTiptap(text: string): TiptapNode[] {
  const nodes: TiptapNode[] = [];
  if (!text) return nodes;

  const lines = text.split("\n");
  lines.forEach((line, lineIdx) => {
    if (lineIdx > 0) nodes.push({ type: "hardBreak" });
    parseInlineLine(line, [], nodes);
  });
  return nodes;
}

function parseInlineLine(input: string, marks: TiptapMark[], out: TiptapNode[]) {
  let pos = 0;
  const pushText = (value: string, activeMarks: TiptapMark[]) => {
    if (!value) return;
    const node: TiptapNode = { type: "text", text: value };
    if (activeMarks.length > 0) node.marks = activeMarks.map((m) => ({ ...m }));
    out.push(node);
  };

  // Token patterns ordered by precedence (including ((ink-circle)) VOYAGE emphasis)
  const pattern = /(\[([^\]]+)\]\(([^)\s]+)\)|\(\(([^)\n]+?)\)\)|\*\*\*([\s\S]+?)\*\*\*|\*\*([\s\S]+?)\*\*|\+\+([\s\S]+?)\+\+|~~([\s\S]+?)~~|\*([^*]+?)\*)/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > pos) {
      pushText(input.slice(pos, match.index), marks);
    }
    if (match[2] !== undefined && match[3] !== undefined) {
      // Link
      const href = match[3].trim();
      if (safeArticleUrl(href)) {
        parseInlineLine(match[2], [...marks, { type: "link", attrs: { href } }], out);
      } else {
        pushText(match[2], marks);
      }
    } else if (match[4] !== undefined) {
      // VOYAGE Ink Circle ((text))
      parseInlineLine(match[4], [...marks, { type: "inkCircle" }], out);
    } else if (match[5] !== undefined) {
      // Bold + Italic
      parseInlineLine(match[5], [...marks, { type: "bold" }, { type: "italic" }], out);
    } else if (match[6] !== undefined) {
      // Bold
      parseInlineLine(match[6], [...marks, { type: "bold" }], out);
    } else if (match[7] !== undefined) {
      // Underline ++text++
      parseInlineLine(match[7], [...marks, { type: "underline" }], out);
    } else if (match[8] !== undefined) {
      // Strike ~~text~~
      parseInlineLine(match[8], [...marks, { type: "strike" }], out);
    } else if (match[9] !== undefined) {
      // Italic *text*
      parseInlineLine(match[9], [...marks, { type: "italic" }], out);
    }
    pos = match.index + match[0].length;
  }

  if (pos < input.length) {
    pushText(input.slice(pos), marks);
  }
}

/**
 * Convert stored Markdown into a Tiptap JSON document for 1:1 Visual Editing.
 */
export function markdownToTiptapDoc(markdown: string): TiptapNode {
  const blocks = parseArticleBlocks(markdown);
  const content: TiptapNode[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case "spacer":
        content.push({ type: "paragraph", attrs: { textAlign: "left", tone: "normal" } });
        break;
      case "divider":
        content.push({ type: "editorialDivider", attrs: { variant: block.variant } });
        break;
      case "paragraph": {
        const inline = parseInlineToTiptap(block.text);
        content.push({
          type: "paragraph",
          attrs: { textAlign: block.align, tone: block.tone },
          ...(inline.length ? { content: inline } : {}),
        });
        break;
      }
      case "heading": {
        const inline = parseInlineToTiptap(block.text);
        content.push({
          type: "heading",
          attrs: { level: block.level, textAlign: block.align },
          ...(inline.length ? { content: inline } : {}),
        });
        break;
      }
      case "quote": {
        const innerParas = block.lines.map((line) => {
          const inline = parseInlineToTiptap(line);
          return {
            type: "paragraph",
            attrs: { textAlign: block.align, tone: "normal" },
            ...(inline.length ? { content: inline } : {}),
          };
        });
        content.push({
          type: "blockquote",
          attrs: { textAlign: block.align },
          content: innerParas,
        });
        break;
      }
      case "statement": {
        const innerParas = block.lines.map((line) => {
          const inline = parseInlineToTiptap(line);
          return {
            type: "paragraph",
            attrs: { textAlign: block.align, tone: "normal" },
            ...(inline.length ? { content: inline } : {}),
          };
        });
        content.push({
          type: "statementBox",
          attrs: { textAlign: block.align },
          content: innerParas,
        });
        break;
      }
      case "manifesto": {
        const innerParas = block.lines.map((line) => {
          const inline = parseInlineToTiptap(line);
          return {
            type: "paragraph",
            attrs: { textAlign: block.align, tone: "normal" },
            ...(inline.length ? { content: inline } : {}),
          };
        });
        content.push({
          type: "manifestoBand",
          attrs: { textAlign: block.align },
          content: innerParas,
        });
        break;
      }
      case "sequenceList":
        content.push({
          type: "bulletList",
          attrs: { textAlign: block.align, listStyle: "sequence" },
          content: block.items.map((item) => {
            const inline = parseInlineToTiptap(item);
            return {
              type: "listItem",
              content: [{ type: "paragraph", attrs: { textAlign: block.align, tone: "normal" }, ...(inline.length ? { content: inline } : {}) }],
            };
          }),
        });
        break;
      case "stat":
        content.push({
          type: "articleStat",
          attrs: { value: block.value, label: block.label, detail: block.detail },
        });
        break;
      case "bulletList":
        content.push({
          type: "bulletList",
          attrs: { textAlign: block.align },
          content: block.items.map((item) => {
            const inline = parseInlineToTiptap(item);
            return {
              type: "listItem",
              content: [{ type: "paragraph", attrs: { textAlign: block.align, tone: "normal" }, ...(inline.length ? { content: inline } : {}) }],
            };
          }),
        });
        break;
      case "orderedList":
        content.push({
          type: "orderedList",
          attrs: { textAlign: block.align },
          content: block.items.map((item) => {
            const inline = parseInlineToTiptap(item);
            return {
              type: "listItem",
              content: [{ type: "paragraph", attrs: { textAlign: block.align, tone: "normal" }, ...(inline.length ? { content: inline } : {}) }],
            };
          }),
        });
        break;
      case "image":
        content.push({
          type: "articleImage",
          attrs: { src: block.src, size: block.size, caption: block.caption },
        });
        break;
      case "gallery":
        content.push({
          type: "articleGallery",
          attrs: { leftSrc: block.leftSrc, rightSrc: block.rightSrc, caption: block.caption },
        });
        break;
    }
  }

  if (content.length === 0) {
    content.push({ type: "paragraph", attrs: { textAlign: "left", tone: "normal" } });
  }

  return { type: "doc", content };
}

function serializeInlineNodes(nodes?: TiptapNode[]): string {
  if (!nodes || nodes.length === 0) return "";
  return nodes
    .map((node) => {
      if (node.type === "hardBreak") return "\n";
      if (node.type !== "text") return "";
      let text = node.text ?? "";
      const marks = node.marks ?? [];
      const hasBold = marks.some((m) => m.type === "bold");
      const hasItalic = marks.some((m) => m.type === "italic");
      const hasUnderline = marks.some((m) => m.type === "underline");
      const hasStrike = marks.some((m) => m.type === "strike");
      const hasInkCircle = marks.some((m) => m.type === "inkCircle");
      const linkMark = marks.find((m) => m.type === "link");

      if (hasBold && hasItalic) text = `***${text}***`;
      else if (hasBold) text = `**${text}**`;
      else if (hasItalic) text = `*${text}*`;

      if (hasUnderline) text = `++${text}++`;
      if (hasStrike) text = `~~${text}~~`;
      if (hasInkCircle) text = `((${text}))`;
      if (linkMark && typeof linkMark.attrs?.href === "string" && safeArticleUrl(linkMark.attrs.href)) {
        text = `[${text}](${linkMark.attrs.href})`;
      }
      return text;
    })
    .join("");
}

/**
 * Convert a Tiptap JSON document back into clean, XSS-safe Markdown.
 * Preserves every empty paragraph (`::space`), alignment, tone, quote, statement box, divider, image & gallery.
 */
export function tiptapDocToMarkdown(doc: TiptapNode): string {
  const nodes = doc.content ?? [];
  const serialized: string[] = [];

  for (const node of nodes) {
    switch (node.type) {
      case "paragraph": {
        const text = serializeInlineNodes(node.content).trim();
        const align = parseAlign(typeof node.attrs?.textAlign === "string" ? node.attrs.textAlign : "left");
        const tone = (node.attrs?.tone === "lead" || node.attrs?.tone === "note" ? node.attrs.tone : "normal") as ParagraphTone;

        if (!text) {
          serialized.push("::space");
          break;
        }
        if (tone !== "normal") {
          const header = align !== "left" ? `:::${tone} ${align}` : `:::${tone}`;
          serialized.push(`${header}\n${text}\n:::`);
        } else if (align !== "left") {
          serialized.push(`:::${align}\n${text}\n:::`);
        } else {
          serialized.push(text);
        }
        break;
      }

      case "heading": {
        const level = Math.min(3, Math.max(1, Number(node.attrs?.level || 2))) as 1 | 2 | 3;
        const text = serializeInlineNodes(node.content).trim();
        if (!text) break;
        const align = parseAlign(typeof node.attrs?.textAlign === "string" ? node.attrs.textAlign : "left");
        const md = `${"#".repeat(level)} ${text}`;
        serialized.push(align !== "left" ? `:::${align}\n${md}\n:::` : md);
        break;
      }

      case "blockquote": {
        const innerNodes = node.content ?? [];
        const firstChildAlign = innerNodes[0]?.attrs?.textAlign;
        const align = parseAlign(
          typeof node.attrs?.textAlign === "string" && node.attrs.textAlign !== "left"
            ? node.attrs.textAlign
            : typeof firstChildAlign === "string"
              ? firstChildAlign
              : "left"
        );
        const lines = innerNodes.map((child) => serializeInlineNodes(child.content).trim()).filter((l, idx, arr) => l || arr.length > 1);
        const header = align !== "left" ? `:::quote ${align}` : ":::quote";
        serialized.push(`${header}\n${lines.join("\n")}\n:::`);
        break;
      }

      case "statementBox": {
        const innerNodes = node.content ?? [];
        const firstChildAlign = innerNodes[0]?.attrs?.textAlign;
        const align = parseAlign(
          typeof node.attrs?.textAlign === "string" && node.attrs.textAlign !== "left"
            ? node.attrs.textAlign
            : typeof firstChildAlign === "string"
              ? firstChildAlign
              : "left"
        );
        const lines = innerNodes.map((child) => serializeInlineNodes(child.content).trim());
        const header = align !== "left" ? `:::statement ${align}` : ":::statement";
        serialized.push(`${header}\n${lines.join("\n")}\n:::`);
        break;
      }

      case "manifestoBand": {
        const innerNodes = node.content ?? [];
        const firstChildAlign = innerNodes[0]?.attrs?.textAlign;
        const align = parseAlign(
          typeof node.attrs?.textAlign === "string" && node.attrs.textAlign !== "left"
            ? node.attrs.textAlign
            : typeof firstChildAlign === "string"
              ? firstChildAlign
              : "left"
        );
        const lines = innerNodes.map((child) => serializeInlineNodes(child.content).trim());
        const header = align !== "left" ? `:::manifesto ${align}` : ":::manifesto";
        serialized.push(`${header}\n${lines.join("\n")}\n:::`);
        break;
      }

      case "articleStat": {
        const value = sanitizeCaption(typeof node.attrs?.value === "string" ? node.attrs.value : "").slice(0, 48);
        if (!value) break;
        const label = sanitizeCaption(typeof node.attrs?.label === "string" ? node.attrs.label : "").slice(0, 80);
        const detail = sanitizeCaption(typeof node.attrs?.detail === "string" ? node.attrs.detail : "").slice(0, 140);
        const parts = [value];
        if (label || detail) parts.push(label);
        if (detail) parts.push(detail);
        serialized.push(`::stat[${parts.join(" | ")}]`);
        break;
      }

      case "bulletList":
      case "orderedList": {
        const items = node.content ?? [];
        const firstAlign = items[0]?.content?.[0]?.attrs?.textAlign;
        const align = parseAlign(
          typeof node.attrs?.textAlign === "string" && node.attrs.textAlign !== "left"
            ? node.attrs.textAlign
            : typeof firstAlign === "string"
              ? firstAlign
              : "left"
        );
        const isSequence = node.type === "bulletList" && node.attrs?.listStyle === "sequence";
        const lines = items
          .map((item, idx) => {
            const text = (item.content ?? []).map((c) => serializeInlineNodes(c.content).trim()).filter(Boolean).join(" ");
            return node.type === "orderedList" ? `${idx + 1}. ${text}` : `- ${text}`;
          })
          .filter((l) => l.length > 2);
        if (lines.length === 0) break;
        const md = lines.join("\n");
        if (isSequence) {
          const header = align !== "left" ? `:::sequence ${align}` : ":::sequence";
          serialized.push(`${header}\n${md}\n:::`);
        } else {
          serialized.push(align !== "left" ? `:::${align}\n${md}\n:::` : md);
        }
        break;
      }

      case "editorialDivider":
      case "horizontalRule": {
        const variant = node.attrs?.variant === "marks" ? "marks" : "line";
        serialized.push(variant === "marks" ? "::divider[marks]" : "::divider");
        break;
      }

      case "articleImage": {
        const src = typeof node.attrs?.src === "string" ? node.attrs.src.trim() : "";
        if (!safeArticleUrl(src)) break;
        const size: ImageSize =
          node.attrs?.size === "wide" ? "wide" : node.attrs?.size === "small" ? "small" : "normal";
        const caption = typeof node.attrs?.caption === "string" ? sanitizeCaption(node.attrs.caption) : "";
        const parts = [src, `size=${size}`];
        if (caption) parts.push(`caption=${caption}`);
        serialized.push(`::image[${parts.join(" | ")}]`);
        break;
      }

      case "articleGallery": {
        const leftSrc = typeof node.attrs?.leftSrc === "string" ? node.attrs.leftSrc.trim() : "";
        const rightSrc = typeof node.attrs?.rightSrc === "string" ? node.attrs.rightSrc.trim() : "";
        if (!safeArticleUrl(leftSrc) || !safeArticleUrl(rightSrc)) break;
        const caption = typeof node.attrs?.caption === "string" ? sanitizeCaption(node.attrs.caption) : "";
        const parts = [leftSrc, rightSrc];
        if (caption) parts.push(`caption=${caption}`);
        serialized.push(`::gallery[${parts.join(" | ")}]`);
        break;
      }
    }
  }

  // Trim trailing empty spacers only at the very end of the document
  while (serialized.length > 0 && serialized[serialized.length - 1] === "::space") {
    serialized.pop();
  }

  return serialized.join("\n\n");
}

/**
 * Validate custom directive URLs in addition to standard Markdown AST checks.
 */
export function validateArticleDirectives(content: string): string | null {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    const imgMatch = /^::image\[(.*)\]$/.exec(trimmed);
    if (imgMatch) {
      const src = parseDirectiveProps(imgMatch[1])[0] || "";
      if (!safeArticleUrl(src)) return "Remove unsafe image URL in ::image block before saving.";
    }
    const galMatch = /^::gallery\[(.*)\]$/.exec(trimmed);
    if (galMatch) {
      const parts = parseDirectiveProps(galMatch[1]);
      if (!safeArticleUrl(parts[0] || "") || !safeArticleUrl(parts[1] || "")) {
        return "Remove unsafe image URL in ::gallery block before saving.";
      }
    }
  }
  return null;
}
