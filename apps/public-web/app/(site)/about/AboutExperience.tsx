"use client";

import { useEffect, useRef, useState } from "react";

const chapters = [
  { number: "01", title: "Movement", subtitle: "The body leads.", text: "Sessions on land and in water. Runs, rides and the moments between them. We believe the practice matters more than the pose." },
  { number: "02", title: "Connection", subtitle: "Never in isolation.", text: "The club is built through shared effort: people meeting at the start, finding their own rhythm, and coming back for the next session." },
  { number: "03", title: "Perspective", subtitle: "More than sport.", text: "Design, stories and ideas belong here too. The things we make are another way to explore what movement can mean." },
] as const;

export function AboutExperience({ lanes = false }: { lanes?: boolean }) {
  const [selected, setSelected] = useState(0);
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (lanes) return;
    const hero = heroRef.current;
    if (!hero) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = hero.getBoundingClientRect();
      const progress = motion.matches ? 0 : Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - window.innerHeight)));
      hero.style.setProperty("--depth", String(progress));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    // The legacy global overflow can put scrolling on body rather than window.
    window.addEventListener("scroll", schedule, { passive: true });
    document.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule);
    motion.addEventListener("change", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      motion.removeEventListener("change", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [lanes]);

  if (lanes) return (
    <div className="about-lanes__instrument">
      <div className="about-lanes__map" aria-hidden="true">
        {chapters.map((chapter, index) => <div key={chapter.number} className={`about-lanes__lane ${selected === index ? "is-selected" : ""}`}><span>{chapter.number}</span><i /></div>)}
        <div className="about-lanes__crossline" />
      </div>
      <div className="about-lanes__control">
        <div className="about-lanes__tabs" role="tablist" aria-label="Explore what moves Voyage">
          {chapters.map((chapter, index) => <button key={chapter.number} id={`about-tab-${index}`} type="button" role="tab" aria-selected={selected === index} aria-controls="about-lane-panel" tabIndex={selected === index ? 0 : -1} onClick={() => setSelected(index)} onKeyDown={(event) => { if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); const next = (selected + (event.key === "ArrowRight" ? 1 : chapters.length - 1)) % chapters.length; setSelected(next); document.getElementById(`about-tab-${next}`)?.focus(); } }}><span>{chapter.number} / {chapter.title}</span><span aria-hidden="true">↗</span></button>)}
        </div>
        <div className="about-lanes__detail" id="about-lane-panel" role="tabpanel" aria-labelledby={`about-tab-${selected}`} key={selected}>
          <span>LANE {chapters[selected].number} / 03</span>
          <h3>{chapters[selected].subtitle}</h3>
          <p>{chapters[selected].text}</p>
        </div>
      </div>
    </div>
  );

  return (
    <section ref={heroRef} className="about-hero" aria-labelledby="about-hero-title">
      <div className="about-hero__stage">
        <div className="about-hero__top"><span>VOYAGE SPORTS CLUB</span><span>ABOUT / AN OPEN WATER STUDY</span></div>
        <div className="about-hero__pool" aria-hidden="true"><div className="about-hero__water" /><div className="about-hero__lane-line about-hero__lane-line--one" /><div className="about-hero__lane-line about-hero__lane-line--two" /><div className="about-hero__lane-line about-hero__lane-line--three" /><span className="about-hero__pool-label">DEEP END<br />NO SHORTCUTS</span></div>
        <div className="about-hero__type"><p className="about-kicker">THE STORY BEHIND VOYAGE</p><h1 id="about-hero-title">BEYOND<br /><em>THE</em> SURFACE<span className="about-hero__period">.</span></h1></div>
        <div className="about-hero__bottom"><span>THERE IS MORE TO FIND OUT.</span><a href="#about-intro-title">DIVE IN <span aria-hidden="true">↓</span></a><span>SCROLL TO EXPLORE</span></div>
      </div>
    </section>
  );
}
