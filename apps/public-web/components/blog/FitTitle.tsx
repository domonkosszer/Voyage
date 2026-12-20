"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Renders a blog title strictly on one line, automatically scaling the font size
 * down for longer titles or narrower viewports so it never wraps onto two lines.
 */
export function FitTitle({
  title,
  className = "",
  maxDesktopPx = 104,
  maxMobilePx = 44,
  minPx = 16,
}: {
  title: string;
  className?: string;
  maxDesktopPx?: number;
  maxMobilePx?: number;
  minPx?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLHeadingElement>(null);

  // Clean SSR initial size estimate so there is no huge jump before hydration.
  const charCount = Math.max(6, title.trim().length);
  const initialVw = Math.min(9, Math.max(2.6, 120 / charCount)).toFixed(2);
  const initialMax = Math.min(maxDesktopPx, Math.max(minPx, Math.round(1250 / charCount)));
  const [fontSize, setFontSize] = useState<number | null>(null);

  useIsoLayoutEffect(() => {
    const container = containerRef.current;
    const text = textRef.current;
    if (!container || !text) return;

    const fit = () => {
      const available = container.clientWidth;
      if (available <= 0) return;

      const cap = window.innerWidth < 640 ? maxMobilePx : maxDesktopPx;
      // Measure natural single-line width at the capped font size.
      text.style.fontSize = `${cap}px`;
      const needed = text.scrollWidth;

      if (needed <= available) {
        setFontSize(cap);
        return;
      }

      // Scale proportionally to fit cleanly inside available width (with a tiny 2px safety margin).
      let next = Math.max(minPx, Math.floor((cap * (available - 2)) / needed));
      text.style.fontSize = `${next}px`;

      // Fine-tune in case font kerning shifts slightly at the smaller size.
      while (text.scrollWidth > available && next > minPx) {
        next -= 1;
        text.style.fontSize = `${next}px`;
      }
      setFontSize(next);
    };

    fit();

    const ro = new ResizeObserver(fit);
    ro.observe(container);
    window.addEventListener("resize", fit);
    document.fonts?.ready.then(fit).catch(() => {});

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [title, maxDesktopPx, maxMobilePx, minPx]);

  return (
    <div ref={containerRef} className="w-full overflow-hidden">
      <h1
        ref={textRef}
        className={`whitespace-nowrap ${className}`}
        style={{
          fontSize: fontSize !== null ? `${fontSize}px` : `clamp(${minPx}px, ${initialVw}vw, ${initialMax}px)`,
        }}
      >
        {title}
      </h1>
    </div>
  );
}
