"use client";

import { useEffect } from "react";

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const phase = (progress: number, start: number, end: number) => clamp((progress - start) / (end - start));

/** Native scroll drives all spatial phases cleanly without scroll-jacking. */
export function CampaignMotion() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sections = Array.from(document.querySelectorAll<HTMLElement>(".voyage-campaign"));
    let frame = 0;
    let last = sections.map(() => -1);

    const update = () => {
      frame = 0;
      if (preference.matches) return;
      const viewport = window.innerHeight;

      sections.forEach((section, index) => {
        const bounds = section.getBoundingClientRect();
        const distance = Math.max(1, bounds.height - viewport);
        const progress = clamp(-bounds.top / distance);

        if (Math.abs(progress - last[index]) < 0.0008) return;
        last[index] = progress;

        if (section.dataset.scene === "runner") {
          section.style.setProperty("--run-enter", phase(progress, 0.0, 0.34).toFixed(4));
          section.style.setProperty("--run-hold", phase(progress, 0.24, 0.68).toFixed(4));
          section.style.setProperty("--run-copy", phase(progress, 0.3, 0.52).toFixed(4));
          section.style.setProperty("--run-copy-out", phase(progress, 0.66, 0.84).toFixed(4));
          section.style.setProperty("--run-light", phase(progress, 0.78, 0.99).toFixed(4));

          if (bounds.bottom > -viewport && bounds.top < viewport * 2) {
            window.dispatchEvent(
              new CustomEvent("voyage:scene", {
                detail: { athlete: "runner", progress },
              }),
            );
          }
        } else if (section.dataset.scene === "cyclist") {
          section.style.setProperty("--cycle-enter", phase(progress, 0.0, 0.32).toFixed(4));
          section.style.setProperty("--cycle-sweep", phase(progress, 0.16, 0.76).toFixed(4));
          section.style.setProperty("--cycle-dark", phase(progress, 0.78, 0.99).toFixed(4));

          if (bounds.bottom > -viewport && bounds.top < viewport * 2) {
            window.dispatchEvent(
              new CustomEvent("voyage:scene", {
                detail: { athlete: "cyclist", progress },
              }),
            );
          }
        }
      });
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const syncPreference = () => {
      if (preference.matches) {
        sections.forEach((section) => {
          [
            "--run-enter",
            "--run-hold",
            "--run-copy",
            "--run-copy-out",
            "--run-light",
            "--cycle-enter",
            "--cycle-sweep",
            "--cycle-dark",
          ].forEach((name) => section.style.removeProperty(name));
        });
      } else {
        last = sections.map(() => -1);
        schedule();
      }
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    preference.addEventListener("change", syncPreference);
    schedule();

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      preference.removeEventListener("change", syncPreference);
      if (frame) cancelAnimationFrame(frame);
      sections.forEach((section) => {
        [
          "--run-enter",
          "--run-hold",
          "--run-copy",
          "--run-copy-out",
          "--run-light",
          "--cycle-enter",
          "--cycle-sweep",
          "--cycle-dark",
        ].forEach((name) => section.style.removeProperty(name));
      });
    };
  }, []);

  return null;
}
