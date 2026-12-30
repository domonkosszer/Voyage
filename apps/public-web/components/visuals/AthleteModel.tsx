"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const AthleteScene = dynamic(() => import("./AthleteScene"), { ssr: false });

type Athlete = "runner" | "cyclist";

/** The poster is the SSR, reduced-motion and WebGL-failure state. The GLB never loads above the fold. */
export function AthleteModel({ athlete }: { athlete: Athlete }) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [activated, setActivated] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReducedMotion(preference.matches);
      if (preference.matches) setReady(false);
    };
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting) setActivated(true);
    }, { threshold: 0.08, rootMargin: "120px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={host} className={`voyage-athlete voyage-athlete--${athlete}${ready ? " is-ready" : ""}${visible ? " is-visible" : ""}`} aria-hidden="true">
      {/* A plain img keeps the translucent edges intact, even before hydration. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="voyage-athlete__poster" src={`/${athlete}/poster.png`} alt="" loading="lazy" decoding="async" />
      {activated && !reducedMotion && !failed && (
        <AthleteScene athlete={athlete} visible={visible} onReady={() => setReady(true)} onError={() => { setReady(false); setFailed(true); }} />
      )}
    </div>
  );
}
