"use client";

import { useEffect } from "react";

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const phase = (progress: number, start: number, end: number) => clamp((progress - start) / (end - start));

/** Native scroll is the timeline: no scroll-jacking, easing lag, or permanent animation loop. */
export function CampaignMotion() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sections = Array.from(document.querySelectorAll<HTMLElement>(".voyage-campaign"));
    let frame = 0;
    let last = [-1, -1];

    const update = () => {
      frame = 0;
      if (preference.matches) return;
      const viewport = window.innerHeight;
      sections.forEach((section, index) => {
        const bounds = (index === 1 ? section.querySelector<HTMLElement>(".voyage-object__sequence") : section)?.getBoundingClientRect();
        if (!bounds) return;
        const progress = clamp(-bounds.top / Math.max(1, bounds.height - viewport));
        if (Math.abs(progress - last[index]) < 0.001) return;
        last[index] = progress;
        if (index === 0) {
          section.style.setProperty("--run-approach", phase(progress, 0.04, 0.37).toFixed(3));
          section.style.setProperty("--run-pull", phase(progress, 0.38, 0.76).toFixed(3));
          section.style.setProperty("--run-dissolve", phase(progress, 0.77, 0.99).toFixed(3));
        } else {
          section.style.setProperty("--cycle-charge", phase(progress, 0.12, 0.58).toFixed(3));
          section.style.setProperty("--cycle-speed", phase(progress, 0.35, 0.82).toFixed(3));
          section.style.setProperty("--cycle-iris", phase(progress, 0.78, 1).toFixed(3));
        }
        if (bounds.bottom > -viewport && bounds.top < viewport * 2) {
          window.dispatchEvent(new CustomEvent("voyage:scene", {
            detail: { athlete: index === 0 ? "runner" : "cyclist", progress },
          }));
        }
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const syncPreference = () => {
      if (preference.matches) {
        sections.forEach((section) => {
          ["--run-approach", "--run-pull", "--run-dissolve", "--cycle-charge", "--cycle-speed", "--cycle-iris"].forEach((name) => section.style.removeProperty(name));
        });
      } else { last = [-1, -1]; schedule(); }
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    preference.addEventListener("change", syncPreference);
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      preference.removeEventListener("change", syncPreference);
      cancelAnimationFrame(frame);
      sections.forEach((section) => {
        ["--run-approach", "--run-pull", "--run-dissolve", "--cycle-charge", "--cycle-speed", "--cycle-iris"].forEach((name) => section.style.removeProperty(name));
      });
    };
  }, []);
  return null;
}
