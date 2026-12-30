import React from "react";
import { parseArticleBlocks, parseInlineToTiptap, type TextAlign, type TiptapNode } from "@/lib/article-format";

function alignClass(align: TextAlign): string {
  if (align === "center") return "article-align-center";
  if (align === "right") return "article-align-right";
  return "article-align-left";
}

function renderInline(text: string, keyPrefix: string): React.ReactNode {
  const nodes = parseInlineToTiptap(text);
  return nodes.map((node: TiptapNode, idx: number) => {
    const key = `${keyPrefix}-${idx}`;
    if (node.type === "hardBreak") return <br key={key} />;
    let el: React.ReactNode = node.text ?? "";
    const marks = node.marks ?? [];
    for (const mark of marks) {
      if (mark.type === "bold") el = <strong key={`${key}-b`}>{el}</strong>;
      else if (mark.type === "italic") el = <em key={`${key}-i`}>{el}</em>;
      else if (mark.type === "underline") el = <u key={`${key}-u`}>{el}</u>;
      else if (mark.type === "strike") el = <s key={`${key}-s`}>{el}</s>;
      else if (mark.type === "inkCircle") {
        el = (
          <span key={`${key}-ink`} className="article-ink-mark">
            {el}
            <svg
              className="article-ink-ring"
              aria-hidden="true"
              viewBox="0 0 160 60"
              preserveAspectRatio="none"
            >
              <path d="M134 9C78 -5 5 11 4 34S141 63 155 28C165 3 82 -1 36 16" />
            </svg>
          </span>
        );
      } else if (mark.type === "link" && typeof mark.attrs?.href === "string") {
        const href = mark.attrs.href;
        const external = /^https?:\/\//i.test(href);
        el = (
          <a
            key={`${key}-a`}
            href={href}
            {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}
          >
            {el}
          </a>
        );
      }
    }
    return <React.Fragment key={key}>{el}</React.Fragment>;
  });
}

export function ArticleContent({ content }: { content: string }) {
  const blocks = parseArticleBlocks(content);
  const chapters = new Map<number, number>();
  for (const [index, block] of blocks.entries()) {
    if (block.type === "heading" && block.level === 2) chapters.set(index, chapters.size + 1);
  }

  return (
    <div className="article-body">
      {blocks.map((block, index) => {
        const key = `b-${index}`;
        switch (block.type) {
          case "spacer":
            return <div key={key} className="article-spacer" aria-hidden="true" />;

          case "divider":
            return block.variant === "marks" ? (
              <div key={key} className="article-divider article-divider--marks" role="separator" aria-label="Section break">
                <span>{"///"}</span>
              </div>
            ) : (
              <hr key={key} className="article-divider article-divider--line" />
            );

          case "paragraph": {
            const toneClass =
              block.tone === "lead"
                ? "article-tone-lead"
                : block.tone === "note"
                  ? "article-tone-note"
                  : "";
            return (
              <p key={key} className={`${alignClass(block.align)} ${toneClass}`.trim()}>
                {renderInline(block.text, key)}
              </p>
            );
          }

          case "heading": {
            const cls = alignClass(block.align);
            if (block.level === 1) return <h1 key={key} className={cls}>{renderInline(block.text, key)}</h1>;
            if (block.level === 2) {
              const chapterIndex = chapters.get(index)!;
              const no = String(chapterIndex).padStart(2, "0");
              return (
                <h2 key={key} id={`chapter-${chapterIndex}`} data-no={`(${no})`} className={cls}>
                  {renderInline(block.text, key)}
                </h2>
              );
            }
            return <h3 key={key} className={cls}>{renderInline(block.text, key)}</h3>;
          }

          case "quote":
            return (
              <blockquote key={key} className={`article-quote ${alignClass(block.align)}`}>
                {block.lines.map((line, lIdx) => (
                  <p key={`${key}-q-${lIdx}`}>{renderInline(line, `${key}-q-${lIdx}`)}</p>
                ))}
              </blockquote>
            );

          case "statement":
            return (
              <aside key={key} className={`article-statement ${alignClass(block.align)}`}>
                {block.lines.map((line, lIdx) => (
                  <p key={`${key}-s-${lIdx}`}>{renderInline(line, `${key}-s-${lIdx}`)}</p>
                ))}
              </aside>
            );

          case "manifesto":
            return (
              <section key={key} className={`article-manifesto ${alignClass(block.align)}`}>
                {block.lines.map((line, lIdx) => (
                  <p
                    key={`${key}-m-${lIdx}`}
                    className={lIdx === 0 ? "article-manifesto__head" : "article-manifesto__copy"}
                  >
                    {renderInline(line, `${key}-m-${lIdx}`)}
                  </p>
                ))}
              </section>
            );

          case "sequenceList":
            return (
              <ul key={key} className={`article-sequence ${alignClass(block.align)}`}>
                {block.items.map((item, iIdx) => (
                  <li key={`${key}-seq-${iIdx}`}>{renderInline(item, `${key}-seq-${iIdx}`)}</li>
                ))}
              </ul>
            );

          case "stat":
            return (
              <aside key={key} className="article-stat">
                {(block.label || block.detail) && (
                  <div className="article-stat__cap">
                    <span>{block.label}</span>
                    {block.detail && <span>{block.detail}</span>}
                  </div>
                )}
                <div className="article-stat__value">{block.value}</div>
              </aside>
            );

          case "bulletList":
            return (
              <ul key={key} className={alignClass(block.align)}>
                {block.items.map((item, iIdx) => (
                  <li key={`${key}-li-${iIdx}`}>{renderInline(item, `${key}-li-${iIdx}`)}</li>
                ))}
              </ul>
            );

          case "orderedList":
            return (
              <ol key={key} className={alignClass(block.align)}>
                {block.items.map((item, iIdx) => (
                  <li key={`${key}-li-${iIdx}`}>{renderInline(item, `${key}-li-${iIdx}`)}</li>
                ))}
              </ol>
            );

          case "image":
            return (
              <figure
                key={key}
                className={`article-figure ${
                  block.size === "wide"
                    ? "article-figure--wide"
                    : block.size === "small"
                      ? "article-figure--small"
                      : ""
                }`.trim()}
              >
                <img src={block.src} alt={block.caption || "Article visual"} loading="lazy" />
                {block.caption && <figcaption>{block.caption}</figcaption>}
              </figure>
            );

          case "gallery":
            return (
              <figure key={key} className="article-gallery">
                <div className="article-gallery__grid">
                  <img src={block.leftSrc} alt={block.caption || "Article visual left"} loading="lazy" />
                  <img src={block.rightSrc} alt={block.caption || "Article visual right"} loading="lazy" />
                </div>
                {block.caption && <figcaption>{block.caption}</figcaption>}
              </figure>
            );
        }
      })}
    </div>
  );
}
