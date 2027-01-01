"use client";

import { useEffect } from "react";

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const phase = (progress: number, start: number, end: number) => clamp((progress - start) / (end - start));
const properties = ["--run-approach", "--run-pull", "--cycle-charge", "--cycle-speed"] as const;

/** Native scroll directs the composition; model clips retain their own cadence. */
export function CampaignMotion() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scenes = ([
      { selector: ".voyage-discover", athlete: "runner" },
      { selector: ".voyage-object", athlete: "cyclist" },
    ] as const).flatMap(({ selector, athlete }) => {
      const section = document.querySelector<HTMLElement>(selector);
      const stage = section?.querySelector<HTMLElement>(".voyage-campaign__stage");
      if (!section || !stage) return [];
      const sequence = section.querySelector<HTMLElement>(".voyage-object__sequence") ?? section;
      return [{ section, sequence, stage, athlete, last: -1 }];
    });
    let frame = 0;

    const reset = () => {
      scenes.forEach(({ section }) => {
        properties.forEach((name) => section.style.removeProperty(name));
      });
      scenes.forEach((scene) => { scene.last = -1; });
    };
    const update = () => {
      frame = 0;
      if (preference.matches || document.hidden) return;
      const viewport = window.innerHeight;
      scenes.forEach((scene) => {
        const { section, sequence, stage, athlete } = scene;
        const bounds = sequence.getBoundingClientRect();
        // Use the actual sticky stage height (svh), not the changing mobile
        // browser viewport. Short landscape stages can also be taller than it.
        const progress = clamp(-bounds.top / Math.max(1, bounds.height - stage.offsetHeight));
        if (Math.abs(progress - scene.last) < 0.001) return;
        scene.last = progress;
        if (athlete === "runner") {
          section.style.setProperty("--run-approach", phase(progress, 0, 0.65).toFixed(3));
          section.style.setProperty("--run-pull", phase(progress, 0.35, 1).toFixed(3));
        } else {
          section.style.setProperty("--cycle-charge", phase(progress, 0, 0.7).toFixed(3));
          section.style.setProperty("--cycle-speed", phase(progress, 0.25, 1).toFixed(3));
        }
        if (bounds.bottom > -viewport && bounds.top < viewport * 2) {
          // Existing renderer contract only; never controls the lower study.
          window.dispatchEvent(new CustomEvent("voyage:scene", { detail: { athlete, progress } }));
        }
      });
    };
    const schedule = () => {
      if (!frame && !preference.matches && !document.hidden) frame = requestAnimationFrame(update);
    };
    const syncPreference = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      reset();
      schedule();
    };
    const syncVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        scenes.forEach((scene) => { scene.last = -1; });
        schedule();
      }
    };
    const observer = new ResizeObserver(schedule);
    scenes.forEach(({ sequence, stage }) => { observer.observe(sequence); observer.observe(stage); });
    // Capture also covers a legacy nested scrolling element, without a second loop.
    window.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("pageshow", schedule);
    document.addEventListener("visibilitychange", syncVisibility);
    preference.addEventListener("change", syncPreference);
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      document.removeEventListener("visibilitychange", syncVisibility);
      preference.removeEventListener("change", syncPreference);
      observer.disconnect();
      cancelAnimationFrame(frame);
      reset();
    };
  }, []);
  return null;
}
