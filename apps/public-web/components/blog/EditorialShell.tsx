"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import "@/app/(site)/blog/[slug]/editorial-shell.css";
import { DEFAULT_ARTICLE_DESIGN, type ArticleDesign } from "@/lib/article-design";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type EditorialNextStory = {
  slug: string;
  title: string;
};

type ChapterItem = {
  id: string;
  no: string;
  label: string;
};

export type EditorialShellProps = {
  title: string;
  excerpt?: string;
  dateLabel: string;
  dateIso: string;
  author?: string;
  category?: string;
  issueNumber?: string;
  coverUrl?: string | null;
  nextStory?: EditorialNextStory | null;
  design?: ArticleDesign;
  /** Render inside Admin Live Preview without negative viewport margins or global theme-color edits */
  embedded?: boolean;
  /** Force mobile editorial layout inside Admin's mobile preview frame */
  previewMobile?: boolean;
  /** Optional custom hero slot for future Step 3 exhibits */
  heroSlot?: React.ReactNode;
  children: React.ReactNode;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function padTwo(n: number) {
  return String(n).padStart(2, "0");
}

function formatShortStampDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return iso.slice(0, 10);
  return `${m[3]}.${m[2]}.${m[1].slice(2)}`;
}

/** Deterministic torn-paper SVG edge inspired by VOYAGE-001.html */
function buildTornEdgePath(seedInit = 14): string {
  let seed = seedInit;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let edge = "M0 25";
  let y = 25;
  for (let x = 0; x <= 1600; x += 4) {
    y = clamp(y + (rand() - 0.5) * 9, 9, 38);
    edge += `L${x} ${(y + rand() * 6).toFixed(1)}`;
  }
  return `${edge}L1600 52H0Z`;
}

function resolveImageRef(ref: string | undefined, coverUrl?: string | null): string | null {
  if (!ref) return null;
  if (ref === "cover") return coverUrl || null;
  return ref;
}

function VoyagePostalStamp({
  issueNumber,
  dateIso,
  ringId,
}: {
  issueNumber?: string;
  dateIso: string;
  ringId: string;
}) {
  const [stamped, setStamped] = useState(false);

  const triggerStamp = () => {
    setStamped(false);
    window.requestAnimationFrame(() => setStamped(true));
  };

  return (
    <button
      type="button"
      className={`ve-stamp${stamped ? " is-stamped" : ""}`}
      aria-label="Stamp this issue"
      title="Stamp this issue"
      onClick={triggerStamp}
      onAnimationEnd={() => setStamped(false)}
    >
      <svg viewBox="0 0 265 160" aria-hidden="true">
        <defs>
          <path id={ringId} d="M 28,80 A52,52 0 1,1 132,80 A52,52 0 1,1 28,80" />
        </defs>
        <g fill="none" stroke="currentColor" strokeWidth="2.3">
          <circle cx="80" cy="80" r="73" />
          <circle cx="80" cy="80" r="68" />
          <circle cx="80" cy="80" r="46" />
          <path d="M139 60q20 -14 40 0t40 0t40 0m-120 12q20 -14 40 0t40 0t40 0m-120 12q20 -14 40 0t40 0t40 0m-120 12q20 -14 40 0t40 0t40 0" />
        </g>
        <text fill="currentColor" fontSize="14.5" fontWeight="700" letterSpacing="2">
          <textPath href={`#${ringId}`} textLength="325">
            {`VOYAGE ✳ FOR THE FEW ✳ NO. ${issueNumber || "001"} ✳ `}
          </textPath>
        </text>
        <use href="#ve-globe" x="48" y="42" width="64" height="55" />
        <text
          x="80"
          y="112"
          textAnchor="middle"
          fill="currentColor"
          fontFamily="monospace"
          fontSize="13"
          fontWeight="bold"
        >
          {formatShortStampDate(dateIso)}
        </text>
      </svg>
    </button>
  );
}

// Preserve the reader's choice until the editor changes the corresponding default.
function useReadingPreference(defaultValue: boolean) {
  const [previousDefault, setPreviousDefault] = useState(defaultValue);
  const [value, setValue] = useState(defaultValue);
  if (previousDefault !== defaultValue) {
    setPreviousDefault(defaultValue);
    setValue(defaultValue);
  }
  return [value, setValue] as const;
}

export function EditorialShell({
  title,
  excerpt,
  dateLabel,
  dateIso,
  author,
  category,
  issueNumber,
  coverUrl,
  nextStory,
  design = DEFAULT_ARTICLE_DESIGN,
  embedded = false,
  previewMobile = false,
  heroSlot,
  children,
}: EditorialShellProps) {
  const [isDark, setIsDark] = useReadingPreference(design.paper === "dark");
  const [isSans, setIsSans] = useReadingPreference(design.font === "sans");
  const [zoomStep, setZoomStep] = useState(0);
  const [openPanel, setOpenPanel] = useState<"reading" | "chapters" | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [heroClean, setHeroClean] = useState(false);

  const shellRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const titleWrapRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const heroTitleWrapRef = useRef<HTMLDivElement>(null);
  const heroTitleRef = useRef<HTMLHeadingElement>(null);

  const togglePaper = useCallback(() => {
    setIsDark((prev) => !prev);
  }, [setIsDark]);

  const tornPath = useMemo(() => buildTornEdgePath(14), []);
  const stampRingId = useMemo(
    () => `ve-ring-${(issueNumber || "001").replace(/[^a-z0-9]/gi, "")}-${embedded ? "preview" : "live"}`,
    [issueNumber, embedded]
  );

  // Keep mobile browser theme-color synced with the paper state
  useEffect(() => {
    if (embedded) return;
    const color = isDark ? "#080808" : "#f7f6f2";
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = color;
  }, [isDark, embedded]);

  // Fit masthead and full-bleed hero titles strictly onto ONE line.
  // Short titles keep their exact natural size; only overflowing titles scale down.
  // Width-guarded so fontSize height changes never re-trigger ResizeObserver loops.
  useIsoLayoutEffect(() => {
    let lastMastWidth = -1;
    let lastHeroWidth = -1;

    const fitOneLine = (
      wrap: HTMLDivElement | null,
      h1: HTMLHeadingElement | null,
      mode: "masthead" | "hero",
      force: boolean
    ) => {
      if (!wrap || !h1) return;
      const available = Math.floor(wrap.clientWidth);
      if (available <= 0) return;

      const prevWidth = mode === "hero" ? lastHeroWidth : lastMastWidth;
      if (!force && available === prevWidth) return;
      if (mode === "hero") lastHeroWidth = available;
      else lastMastWidth = available;

      const minPx = 14;
      h1.classList.remove("is-wrapped");

      let baseSize: number;
      if (mode === "hero") {
        // Measure natural CSS clamp(44px, 11vw, 180px) so short titles stay 100% untouched.
        h1.style.fontSize = "";
        baseSize = Number.parseFloat(window.getComputedStyle(h1).fontSize) || 44;
      } else {
        const isCompact = embedded ? available < 540 : window.innerWidth <= 740;
        baseSize = isCompact ? Math.min(82, available * 0.22) : Math.min(220, available * 0.19);
        h1.style.fontSize = `${baseSize}px`;
      }

      const naturalWidth = Math.ceil(h1.getBoundingClientRect().width);
      if (naturalWidth <= available) return;

      let next = Math.max(minPx, Math.floor((baseSize * (available - 4)) / naturalWidth));
      h1.style.fontSize = `${next}px`;

      while (Math.ceil(h1.getBoundingClientRect().width) > available && next > minPx) {
        next -= 1;
        h1.style.fontSize = `${next}px`;
      }
    };

    const fitAll = (force = false) => {
      fitOneLine(titleWrapRef.current, titleRef.current, "masthead", force);
      fitOneLine(heroTitleWrapRef.current, heroTitleRef.current, "hero", force);
    };

    fitAll(true);
    const onResize = () => fitAll(false);
    const ro = new ResizeObserver(onResize);
    if (titleWrapRef.current) ro.observe(titleWrapRef.current);
    if (heroTitleWrapRef.current) ro.observe(heroTitleWrapRef.current);
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(() => fitAll(true)).catch(() => {});

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [title, design.hero.style, design.template, embedded]);

  // Discover chapter headings automatically from rendered content
  useEffect(() => {
    const container = contentRef.current;
    if (!container) return;

    let headings = Array.from(container.querySelectorAll<HTMLElement>("h2"));
    if (headings.length === 0) {
      headings = Array.from(container.querySelectorAll<HTMLElement>("h1, h3"));
    }

    const discovered: ChapterItem[] = headings
      .map((el, idx) => {
        const label = (el.textContent || "").trim();
        if (!label) return null;
        const id = el.id || `chapter-${idx + 1}`;
        el.id = id;
        const no = padTwo(idx + 1);
        if (el.tagName === "H2") {
          el.dataset.no = `(${no})`;
        }
        return { id, no, label };
      })
      .filter((item): item is ChapterItem => item !== null);

    setChapters(discovered);
    if (discovered.length > 0) {
      setActiveChapterId(discovered[0].id);
    }
  }, [children]);

  // Reading progress bar + active chapter tracking on scroll
  useEffect(() => {
    if (embedded) return;
    let raf = 0;

    const update = () => {
      raf = 0;
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const ratio = clamp(window.scrollY / maxScroll, 0, 1);
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${ratio})`;
      }

      if (chapters.length > 0) {
        const threshold = window.innerHeight * 0.4;
        let currentId = chapters[0].id;
        for (const ch of chapters) {
          const el = document.getElementById(ch.id);
          if (el && el.getBoundingClientRect().top <= threshold) {
            currentId = ch.id;
          }
        }
        setActiveChapterId(currentId);
      }
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [chapters, embedded]);

  // Close panels on outside click or Escape
  useEffect(() => {
    if (!openPanel) return;

    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenPanel(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPanel(null);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openPanel]);

  const zoomFactor = 1 + zoomStep * 0.08;
  const displayCategory = design.issueLabel?.trim() || category?.trim() || "Journal";
  const displayAuthor = author?.trim() || "VOYAGE";

  const heroImageUrl = resolveImageRef(design.hero.image || (design.hero.style === "fullbleed" ? "cover" : undefined), coverUrl);
  const useFullBleedHero = !heroSlot && design.hero.style === "fullbleed" && Boolean(heroImageUrl);
  const sideVisualUrl = resolveImageRef(design.sideVisual?.src, coverUrl);
  const showStamp = Boolean(design.showStamp || design.template === "letter");
  const telemetryItems = design.telemetry ?? [];

  return (
    <div
      id={embedded ? undefined : "top"}
      ref={shellRef}
      data-template={design.template}
      data-accent={design.accent}
      data-hero={design.hero.style}
      data-density={design.density || "standard"}
      className={`voyage-editorial${isDark ? " is-dark" : ""}${isSans ? " is-sans" : ""}${embedded ? " is-embedded" : ""}${previewMobile ? " is-preview-mobile" : ""}`}
      style={{ ["--zoom" as string]: String(zoomFactor) }}
    >
      {/* Shared VOYAGE SVG iconography */}
      <svg className="ve-defs" aria-hidden="true">
        <defs>
          <symbol id="ve-star" viewBox="0 0 100 100">
            <g stroke="currentColor" strokeLinecap="round" fill="none">
              <path
                strokeWidth="8"
                d="M42 6Q49 48 59 93M8 62Q43 49 94 37M12 32Q53 49 87 70M28 88Q46 56 73 10"
              />
              <path
                strokeWidth="2.5"
                d="M39 5Q52 72 62 96M5 64L95 34M9 29Q54 51 84 73M25 92Q50 56 71 8M45 10L53 79M9 59L89 40M21 39L90 71M62 21L31 88"
              />
            </g>
          </symbol>
          <symbol id="ve-arrow" viewBox="0 0 36 30">
            <path d="M1 15h33M21 2l13 13-13 13" fill="none" stroke="currentColor" strokeWidth="2" />
          </symbol>
          <symbol id="ve-globe" viewBox="0 0 40 40">
            <g fill="none" stroke="currentColor" strokeWidth="1.7" transform="rotate(-26 20 20)">
              <circle cx="20" cy="20" r="18" />
              <ellipse cx="20" cy="20" rx="9" ry="18" />
              <path d="M20 2v36M2 20h36M5 10q15 6 30 0M5 30q15-6 30 0" />
            </g>
          </symbol>
        </defs>
      </svg>

      {/* Sticky Editorial Top Bar */}
      <header ref={headerRef} className="ve-header">
        <div className="ve-bar">
          <Link className="ve-brand" href="/" aria-label="VOYAGE home" onClick={embedded ? (e) => e.preventDefault() : undefined}>
            <svg aria-hidden="true">
              <use href="#ve-globe" />
            </svg>
            VOYAGE
          </Link>

          <Link className="ve-back" href="/blog" onClick={embedded ? (e) => e.preventDefault() : undefined}>
            <svg aria-hidden="true">
              <use href="#ve-arrow" />
            </svg>
            All stories
          </Link>

          <div className="ve-tools">
            <button
              type="button"
              className="ve-type-btn"
              aria-expanded={openPanel === "reading"}
              aria-controls="ve-reading-panel"
              aria-label="Reading settings"
              onClick={() => setOpenPanel((p) => (p === "reading" ? null : "reading"))}
            >
              Aa
            </button>

            {chapters.length > 0 && (
              <button
                type="button"
                className="ve-menu-btn"
                aria-expanded={openPanel === "chapters"}
                aria-controls="ve-chapters-panel"
                aria-label="Contents"
                onClick={() => setOpenPanel((p) => (p === "chapters" ? null : "chapters"))}
              >
                <span>Contents</span>
                <svg viewBox="0 0 26 20" aria-hidden="true">
                  <path d="M0 5h26M0 15h26" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </button>
            )}
          </div>

          <div ref={progressRef} className="ve-progress" aria-hidden="true" />
        </div>

        {/* Aa Reading Settings Dropdown */}
        {openPanel === "reading" && (
          <div id="ve-reading-panel" className="ve-panel ve-reading-panel">
            <div className="ve-reading-row">
              <span>Type size</span>
              <span className="ve-zoom-controls">
                <button
                  type="button"
                  aria-label="Smaller text"
                  disabled={zoomStep <= -2}
                  onClick={() => setZoomStep((s) => clamp(s - 1, -2, 4))}
                >
                  −
                </button>
                <button
                  type="button"
                  aria-label="Larger text"
                  disabled={zoomStep >= 4}
                  onClick={() => setZoomStep((s) => clamp(s + 1, -2, 4))}
                >
                  +
                </button>
              </span>
            </div>

            <div className="ve-reading-row">
              <button type="button" aria-pressed={isSans} onClick={() => setIsSans(true)}>
                Sans
              </button>
              <button
                type="button"
                className="ve-font-serif"
                aria-pressed={!isSans}
                onClick={() => setIsSans(false)}
              >
                Serif
              </button>
            </div>

            <button
              type="button"
              className="ve-theme-toggle"
              aria-pressed={isDark}
              onClick={togglePaper}
            >
              {isDark ? "Light paper" : "Dark paper"}
            </button>
          </div>
        )}

        {/* Auto-Generated Chapter Contents Dropdown */}
        {openPanel === "chapters" && chapters.length > 0 && (
          <nav id="ve-chapters-panel" aria-label="In this story" className="ve-panel ve-chapters-panel">
            {chapters.map((ch) => (
              <a
                key={ch.id}
                href={`#${ch.id}`}
                aria-current={activeChapterId === ch.id ? "location" : undefined}
                onClick={() => setOpenPanel(null)}
              >
                <small>{ch.no}</small>
                <span>{ch.label}</span>
              </a>
            ))}
          </nav>
        )}
      </header>

      <main>
        <article>
          {/* Optional Custom Hero Slot (Step 3) OR Full-Bleed Image Hero (Step 2) */}
          {heroSlot ? (
            heroSlot
          ) : useFullBleedHero && heroImageUrl ? (
            <div className={`ve-hero${heroClean ? " is-clean" : ""}`}>
              <img className="ve-hero-img" src={heroImageUrl} alt={design.hero.caption || title} />
              <div className="ve-hero-overlay">
                <div ref={heroTitleWrapRef} className="ve-hero-title-wrap">
                  <h1 ref={heroTitleRef} className="ve-hero-title">
                    {title}
                  </h1>
                </div>
                {excerpt?.trim() && <p className="ve-hero-sub">{excerpt.trim()}</p>}
              </div>
              <button
                type="button"
                className="ve-hero-toggle"
                aria-label={heroClean ? "Show lettering" : "View photograph without lettering"}
                aria-pressed={heroClean}
                title="Toggle lettering"
                onClick={() => setHeroClean((v) => !v)}
              >
                <svg aria-hidden="true">
                  <use href="#ve-star" />
                </svg>
              </button>
              {design.hero.tornEdge && (
                <svg className="ve-rip" preserveAspectRatio="none" viewBox="0 0 1600 52" aria-hidden="true">
                  <path d={tornPath} />
                </svg>
              )}
            </div>
          ) : (
            /* Editorial Masthead with Giant Fit-Width Headline + Blue VOYAGE Star Invert Switch */
            <div className="ve-mast">
              <div className="ve-name">
                <div ref={titleWrapRef} className="ve-title-wrap">
                  <h1 ref={titleRef} className="ve-title">
                    {title}
                  </h1>
                </div>

                <button
                  type="button"
                  className="ve-star-switch"
                  aria-label={isDark ? "Switch to light paper" : "Switch to dark paper"}
                  aria-pressed={isDark}
                  title={isDark ? "Switch to light paper" : "Switch to dark paper"}
                  onClick={togglePaper}
                >
                  <svg aria-hidden="true">
                    <use href="#ve-star" />
                  </svg>
                </button>
              </div>

              <div className="ve-credit">
                {excerpt?.trim() ? <p className="ve-excerpt">{excerpt.trim()}</p> : <span />}
                <div className="ve-meta">
                  <span>Words by {displayAuthor}</span>
                  <time dateTime={dateIso}>{dateLabel}</time>
                </div>
              </div>
            </div>
          )}

          {/* Field Report Telemetry Strip (optional, ideal for Field Report archetype) */}
          {telemetryItems.length > 0 && (
            <section className="ve-telemetry" aria-label="Story metrics">
              {telemetryItems.map((item, idx) => (
                <div key={`${item.label}-${idx}`} className="ve-telemetry-item">
                  <span className="ve-telemetry-label">{item.label}</span>
                  <span className="ve-telemetry-value">{item.value}</span>
                </div>
              ))}
            </section>
          )}

          {/* Body Layout by Archetype */}
          <div className="ve-body-wrap">
            {design.template === "manifesto" ? (
              <div className="ve-manifesto-grid">
                <div ref={contentRef} className="ve-content">
                  {children}
                </div>
              </div>
            ) : design.template === "split" ? (
              <div className="ve-split-grid">
                <div ref={contentRef} className="ve-content">
                  {children}
                </div>
                {sideVisualUrl ? (
                  <figure className="ve-split-visual">
                    <div className="ve-plate">
                      <img src={sideVisualUrl} alt={design.sideVisual?.caption || title} />
                      <i aria-hidden="true" />
                      <i aria-hidden="true" />
                      <i aria-hidden="true" />
                      <i aria-hidden="true" />
                    </div>
                    {(design.sideVisual?.label || design.sideVisual?.caption) && (
                      <figcaption className="ve-plate-cap">
                        <span>{design.sideVisual?.label || "FIG. 01"}</span>
                        {design.sideVisual?.caption && <span>{design.sideVisual.caption}</span>}
                      </figcaption>
                    )}
                  </figure>
                ) : (
                  <aside className="ve-rail" aria-label="Story details">
                    <div className="ve-rail-tag">
                      {displayCategory}
                      {issueNumber ? ` / ${issueNumber}` : ""}
                    </div>
                    <time dateTime={dateIso}>{dateLabel}</time>
                    <span>Words by {displayAuthor}</span>
                    {showStamp && (
                      <div style={{ marginTop: "1.4em" }}>
                        <VoyagePostalStamp issueNumber={issueNumber} dateIso={dateIso} ringId={stampRingId} />
                      </div>
                    )}
                  </aside>
                )}
              </div>
            ) : (
              /* editorial | letter | field */
              <div className="ve-editorial-grid">
                <aside className="ve-rail" aria-label="Story details">
                  <div className="ve-rail-tag">
                    {displayCategory}
                    {issueNumber ? ` / ${issueNumber}` : ""}
                  </div>
                  <time dateTime={dateIso}>{dateLabel}</time>
                  <span>Words by {displayAuthor}</span>

                  {chapters.length > 0 && (
                    <nav className="ve-rail-chapters" aria-label="Chapters">
                      {chapters.map((ch) => (
                        <a
                          key={ch.id}
                          href={`#${ch.id}`}
                          aria-current={activeChapterId === ch.id ? "location" : undefined}
                        >
                          <small>{ch.no}</small>
                          <span>{ch.label}</span>
                        </a>
                      ))}
                    </nav>
                  )}

                  {showStamp && design.template !== "letter" && (
                    <div style={{ marginTop: "1.8em" }}>
                      <VoyagePostalStamp issueNumber={issueNumber} dateIso={dateIso} ringId={stampRingId} />
                    </div>
                  )}
                </aside>

                <div ref={contentRef} className="ve-content">
                  {children}
                </div>

                {design.template === "letter" && showStamp && (
                  <div className="ve-letter-aside">
                    <VoyagePostalStamp issueNumber={issueNumber} dateIso={dateIso} ringId={stampRingId} />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Optional Closing Sign-Off Band */}
          {design.signoff && (design.signoff.lead || design.signoff.headline || design.signoff.signature) && (
            <section className="ve-signoff">
              {design.signoff.lead && <p className="ve-signoff-lead">{design.signoff.lead}</p>}
              {design.signoff.headline && <p className="ve-signoff-head">{design.signoff.headline}</p>}
              {design.signoff.signature && <p className="ve-signoff-sig">{design.signoff.signature}</p>}
            </section>
          )}
        </article>
      </main>

      {/* Editorial Footer */}
      <footer className="ve-footer">
        <Link className="ve-footer-back" href="/blog" onClick={embedded ? (e) => e.preventDefault() : undefined}>
          <svg aria-hidden="true">
            <use href="#ve-arrow" />
          </svg>
          All stories
        </Link>

        {nextStory ? (
          <Link
            className="ve-footer-next"
            href={`/blog/${encodeURIComponent(nextStory.slug)}`}
            onClick={embedded ? (e) => e.preventDefault() : undefined}
          >
            <span>Next</span>
            <strong>{nextStory.title}</strong>
          </Link>
        ) : (
          <span />
        )}

        <a
          className="ve-footer-top"
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            if (!embedded) window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          Back to top
          <svg aria-hidden="true">
            <use href="#ve-arrow" />
          </svg>
        </a>
      </footer>
    </div>
  );
}
