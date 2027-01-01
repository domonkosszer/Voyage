import Link from "next/link";
import "../voyage-motion.css";
import "../voyage-track-pool.css";
import { HeroScroll } from "../../components/visuals/HeroScroll";
import { AthleteModel } from "../../components/visuals/AthleteModel";
import { CampaignMotion } from "../../components/visuals/CampaignMotion";
import { TrackPoolScene } from "../../components/visuals/TrackPoolScene";

const runnerLines = ["THERE IS", "MORE TO", "FIND OUT."];

export default function HomePage() {
  return (
    <main className="voyage-home">
      <HeroScroll />
      <CampaignMotion />
      <section id="discover" className="voyage-discover voyage-campaign" aria-labelledby="discover-title">
        <div className="voyage-discover__stage voyage-campaign__stage">
          <div className="voyage-campaign__field voyage-campaign__field--dark" aria-hidden="true">
            <span className="voyage-campaign__horizon" />
          </div>
          <div className="voyage-section-index"><span>THE IDEA / 001</span><span>BEYOND WHAT IS EXPECTED</span></div>
          <div className="voyage-runner__type" aria-hidden="true">
            {runnerLines.map((line, lineIndex) => (
              <span className={`voyage-runner__line voyage-runner__line--${lineIndex + 1}`} key={line}>
                {line}
              </span>
            ))}
          </div>
          <h2 id="discover-title" className="sr-only">There is more to find out.</h2>
          <AthleteModel athlete="runner" />
          <div className="voyage-discover__content">
            <p className="voyage-discover__copy">For those who refuse to settle, every achievement reveals another standard. The work continues.</p>
            <Link className="voyage-text-link" href="/about">THE STORY BEHIND VOYAGE</Link>
          </div>
        </div>
      </section>
      <section className="voyage-object voyage-campaign" aria-labelledby="object-title">
        <div className="voyage-object__sequence">
          <div className="voyage-object__stage voyage-campaign__stage">
            <div className="voyage-campaign__field voyage-campaign__field--light" aria-hidden="true">
              <span className="voyage-campaign__horizon" />
            </div>
            <div className="voyage-section-index"><span>THE WORK / 002</span><span>AN INTERACTIVE STUDY</span></div>
            <div className="voyage-object__intro"><p className="voyage-eyebrow">THE STANDARD KEEPS RISING</p><h2 id="object-title">There is<br /><em>always another<br />level.</em></h2></div>
            <AthleteModel athlete="cyclist" />
          </div>
        </div>
      </section>
      <TrackPoolScene />
      <section className="voyage-finale" aria-label="Explore Voyage">
        <div className="voyage-portal-list">
          <Link href="/in-progress" className="voyage-portal">
            <span className="voyage-portal__index">01</span>
            <strong>In Progress</strong>
            <p>Training, ideas, and the standards behind every decision.</p>
          </Link>
          <Link href="/blog" className="voyage-portal">
            <span className="voyage-portal__index">02</span>
            <strong>Blog</strong>
            <p>On ambition, discipline, and what it takes to keep evolving.</p>
          </Link>
          <Link href="/collection/drop-01" className="voyage-portal">
            <span className="voyage-portal__index">03</span>
            <strong>Collection</strong>
            <p>Considered pieces for those who expect more of themselves.</p>
          </Link>
        </div>
      </section>
      <footer className="voyage-footer"><span>FOR THE FEW.</span><span>© VOYAGE SPORTS CLUB</span></footer>
    </main>
  );
}
