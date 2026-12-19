"use client";

import { useState } from "react";

const PACES = [
  { label: "BASE", duration: 12 },
  { label: "TEMPO", duration: 7 },
  { label: "PEAK", duration: 4 },
] as const;

/** A miniature running track, with adjustable lap rhythm rather than invented athlete metrics. */
export function PaceTrack() {
  const [pace, setPace] = useState(0);
  const [running, setRunning] = useState(false);
  return (
    <div className="pace-instrument">
      <div className="pace-instrument__heading"><span>01 / AN OBJECT IN MOTION</span><span>THE WORK IS THE STANDARD</span></div>
      <div className="pace-instrument__body">
        <div className="pace-instrument__track" role="img" aria-label={`Running track with a ${PACES[pace].label.toLowerCase()} pace marker${running ? " in motion" : " paused"}`}>
          <svg viewBox="0 0 600 380" aria-hidden="true" className="pace-instrument__svg">
            <rect x="12" y="12" width="576" height="356" rx="178" fill="none" stroke="currentColor" strokeWidth="1" opacity=".17" />
            <rect x="34" y="34" width="532" height="312" rx="156" fill="none" stroke="currentColor" strokeWidth="1" opacity=".35" />
            <rect x="56" y="56" width="488" height="268" rx="134" fill="none" stroke="currentColor" strokeWidth="2" opacity=".8" />
            <rect x="78" y="78" width="444" height="224" rx="112" fill="none" stroke="currentColor" strokeWidth="1" opacity=".22" />
            <path d="M300 56v22 M300 302v22" stroke="currentColor" opacity=".4" />
            <circle cx="0" cy="0" r="7" className="pace-instrument__marker" style={{ animationDuration: `${PACES[pace].duration}s`, animationPlayState: running ? "running" : "paused" }} />
          </svg>
          <div className="pace-instrument__center"><span>VOYAGE / MOVEMENT STUDY</span><strong>{PACES[pace].label}</strong><span>THE WORK CONTINUES</span></div>
        </div>
        <div className="pace-instrument__controls">
          <p>No final form.<br /><em>Only the next standard.</em></p>
          <div className="pace-instrument__settings" aria-label="Track pace">
            {PACES.map((item, index) => <button type="button" key={item.label} className={pace === index ? "is-active" : ""} aria-pressed={pace === index} onClick={() => setPace(index)}>{item.label}</button>)}
          </div>
          <button type="button" className="pace-instrument__toggle" onClick={() => setRunning((value) => !value)} aria-label={running ? "Pause track marker" : "Start track marker"}>{running ? "PAUSE THE LAP" : "START A LAP"}<span aria-hidden="true">↗</span></button>
        </div>
      </div>
      <p className="pace-instrument__note">Progress is earned in repetition.</p>
    </div>
  );
}
