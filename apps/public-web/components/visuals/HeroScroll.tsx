"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const phase = (progress: number, start: number, end: number) => clamp((progress - start) / (end - start));

export function HeroScroll() {
  const sectionRef = useRef<HTMLElement>(null);
  const frame = useRef(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = () => {
      frame.current = 0;
      if (reduced.matches) {
        section.style.setProperty("--hero-progress", "0");
        section.style.setProperty("--hero-dive", "0");
        section.style.setProperty("--hero-focus", "0");
        section.style.setProperty("--hero-eclipse", "0");
        return;
      }
      const bounds = section.getBoundingClientRect();
      const distance = Math.max(1, bounds.height - window.innerHeight);
      const progress = clamp(-bounds.top / distance);
      section.style.setProperty("--hero-progress", progress.toFixed(4));
      section.style.setProperty("--hero-dive", phase(progress, 0.0, 0.46).toFixed(4));
      section.style.setProperty("--hero-focus", phase(progress, 0.14, 0.56).toFixed(4));
      section.style.setProperty("--hero-eclipse", phase(progress, 0.64, 0.99).toFixed(4));
    };

    const schedule = () => {
      if (!frame.current) frame.current = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    reduced.addEventListener("change", schedule);

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduced.removeEventListener("change", schedule);
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, []);

  return (
    <section ref={sectionRef} className="voyage-hero" aria-label="Voyage introduction">
      <div className="voyage-hero__stage">
        <div className="voyage-hero__topline">
          <span>VOYAGE SPORTS CLUB</span>
          <nav className="voyage-hero__nav" aria-label="Main navigation">
            <Link href="/about">About</Link>
            <Link href="/blog">Blog</Link>
            <Link href="/collection/drop-01">Collection</Link>
            <Link href="/in-progress">In Progress</Link>
          </nav>
          <span>THE PURSUIT OF EXCELLENCE</span>
        </div>

        <div className="voyage-hero__composition">
          <div className="voyage-hero__view" aria-hidden="true">
            <span>for the</span>
            <span>few.</span>
          </div>
          <h1 className="voyage-hero__wordmark">
            VOYAGE.<span className="sr-only"> for the few.</span>
          </h1>
        </div>

        <p className="voyage-hero__caption">Excellence is the standard.</p>
        <div className="voyage-hero__eclipse" aria-hidden="true" />
      </div>
    </section>
  );
}
