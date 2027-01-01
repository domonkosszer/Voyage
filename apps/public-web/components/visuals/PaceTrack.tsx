"use client";

import { useEffect, useId, useRef, useState } from "react";
import "../../app/voyage-study.css";

const PACES = [
  { label: "BASE", duration: 12 },
  { label: "TEMPO", duration: 7 },
  { label: "PEAK", duration: 4 },
] as const;

/** A linear rhythm study. Cycle durations are design rhythms, not athlete metrics. */
export function PaceTrack() {
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const phase = useRef(0);
  const duration = useRef<number>(PACES[0].duration);
  const [pace, setPace] = useState(0);
  const [running, setRunning] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(false);
  // Start with a static SSR/hydration state until the preference is known.
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => {
      setReducedMotion(preference.matches);
      // Enabling reduced motion also clears play intent; disabling it never autoplays.
      if (preference.matches) setRunning(false);
    };
    const syncVisibility = () => setPageVisible(document.visibilityState === "visible");
    syncPreference();
    syncVisibility();
    preference.addEventListener("change", syncPreference);
    document.addEventListener("visibilitychange", syncVisibility);
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
    });
    if (root.current) observer.observe(root.current);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", syncPreference);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  const active = running && visible && pageVisible && !reducedMotion;

  useEffect(() => {
    if (!active) return;
    let frame = 0;
    let previous: number | null = null;
    const tick = (now: number) => {
      // Never account for hidden-tab elapsed time, even before React handles visibility.
      if (document.visibilityState !== "visible") {
        previous = null;
      } else {
        if (previous !== null) {
          phase.current = (phase.current + (now - previous) / (duration.current * 1000)) % 1;
          if (marker.current) {
            marker.current.style.transform = `translate3d(${phase.current * 100}%, 0, 0)`;
          }
        }
        previous = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);

  const status = reducedMotion ? "STATIC / REDUCED MOTION" : active ? "LAP IN MOTION" : running ? "LAP ON HOLD" : "LAP PAUSED";

  return (
    <section ref={root} className="movement-study" aria-labelledby={`${id}-title`} lang="en">
      <div className="movement-study__chapter">
        <span>AN OBJECT IN MOTION</span>
        <span>VOYAGE / MOVEMENT STUDY</span>
      </div>

      <h2 id={`${id}-title`} className="movement-study__title">
        <span>THE WORK</span>{" "}
        <span>IS THE STANDARD.</span>
      </h2>

      <div className="movement-study__editorial">
        <p className="movement-study__maxim">Progress is earned<br />in repetition.</p>
        <p className="movement-study__intro">No finish line. Only the next standard.<br />Choose your rhythm. Begin again.</p>
      </div>

      <div className="movement-study__instrument">
        <div className="movement-study__readout" aria-live="polite" aria-atomic="true">
          <span>{status}</span>
          <span>{PACES[pace].label} / {PACES[pace].duration} SEC PER LAP</span>
        </div>
        <div
          className="movement-study__track"
          role="img"
          aria-label={`Linear lap study. ${PACES[pace].label.toLowerCase()} rhythm, ${PACES[pace].duration} seconds per lap. ${reducedMotion ? "Static view, reduced motion enabled." : active ? "Marker in motion." : "Marker paused."}`}
        >
          <div className="movement-study__rail" aria-hidden="true">
            <span ref={marker} className="movement-study__marker"><span /></span>
          </div>
        </div>
        <div className="movement-study__controls">
          <div className="movement-study__paces" role="group" aria-label="Lap rhythm" aria-describedby={`${id}-note`}>
            {PACES.map((item, index) => (
              <button
                type="button"
                key={item.label}
                aria-pressed={pace === index}
                onClick={() => {
                  // Update the rate only, never the normalized phase or the animation loop.
                  duration.current = item.duration;
                  setPace(index);
                }}
              >{item.label}</button>
            ))}
          </div>
          <button
            type="button"
            className="movement-study__toggle"
            disabled={reducedMotion}
            aria-describedby={`${id}-note`}
            onClick={() => setRunning((value) => !value)}
          >
            <span>{running ? "PAUSE LAB" : "START LAB"}</span>
            <span aria-hidden="true">{running ? "Ⅱ" : "→"}</span>
          </button>
        </div>
        <p id={`${id}-note`} className="movement-study__note">
          {reducedMotion
            ? "A still study for reduced motion. Select a rhythm to explore its lap duration."
            : "A study in rhythm, not a measure of performance. Each lap returns to the start."}
        </p>
      </div>
    </section>
  );
}
