import Link from "next/link";
import { SiteNav } from "@/components/shell/SiteNav";

/** Editorial home for the evolving work behind Voyage. Add verified updates here as they happen. */
const threads = [
  { number: "01 / TRAINING", title: "The practice", copy: "The sessions, the repetitions and the quiet work in between. This space is for training notes, lessons learned and the routines that make progress possible." },
  { number: "02 / CHALLENGES", title: "The next horizon", copy: "The goals worth working toward. When a challenge is set, its preparation and the journey toward it will live here — not just the result." },
  { number: "03 / BUILDING", title: "Behind Voyage", copy: "An open look at the ideas, experiments and decisions shaping the club and its collection. A work in progress, by design." },
];

export default function InProgressPage() {
  return <>
    <SiteNav />
    <main className="voyage-progress">
      <div className="voyage-section-index"><span>VOYAGE SPORTS CLUB</span><span>A LIVING PAGE / 001</span></div>
      <header className="voyage-progress__header">
        <p className="voyage-eyebrow">THE WORK BEHIND THE VIEW</p>
        <h1>In Progress.</h1>
        <p>There is no finished version of the journey. A place for the training, challenges and ideas that shape what Voyage becomes — shared as they take shape.</p>
      </header>
      <div className="voyage-progress__grid">
        {threads.map((thread) => <section key={thread.number} className="voyage-progress__entry"><span>{thread.number}</span><h2>{thread.title}</h2><p>{thread.copy}</p></section>)}
      </div>
      <p className="voyage-progress__outro">The process is the point.</p>
      <Link className="voyage-text-link" href="/blog">READ THE STORIES <span aria-hidden="true">↗</span></Link>
    </main>
  </>;
}
