import Link from "next/link";
import "../voyage-motion.css";
import { HeroScroll } from "../../components/visuals/HeroScroll";
import { PaceTrack } from "../../components/visuals/PaceTrack";
import { AthleteModel } from "../../components/visuals/AthleteModel";
import { CampaignMotion } from "../../components/visuals/CampaignMotion";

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
            <span className="voyage-campaign__lane voyage-campaign__lane--a" />
            <span className="voyage-campaign__lane voyage-campaign__lane--b" />
            <span className="voyage-campaign__lane voyage-campaign__lane--c" />
            <span className="voyage-runner__track" />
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
          <span className="voyage-runner__portal" aria-hidden="true" />
        </div>
      </section>
      <section className="voyage-object voyage-campaign" aria-labelledby="object-title">
        <div className="voyage-object__sequence">
        <div className="voyage-object__stage voyage-campaign__stage">
          <div className="voyage-campaign__field voyage-campaign__field--light" aria-hidden="true">
            <span className="voyage-campaign__horizon" />
            <span className="voyage-campaign__lane voyage-campaign__lane--a" />
            <span className="voyage-campaign__lane voyage-campaign__lane--b" />
            <span className="voyage-campaign__lane voyage-campaign__lane--c" />
            <span className="voyage-cyclist__grid" />
            <span className="voyage-cyclist__speed" />
            <span className="voyage-cyclist__wheel voyage-cyclist__wheel--rear" />
            <span className="voyage-cyclist__wheel voyage-cyclist__wheel--front" />
          </div>
          <div className="voyage-section-index"><span>THE WORK / 002</span><span>AN INTERACTIVE STUDY</span></div>
          <div className="voyage-object__intro"><p className="voyage-eyebrow">THE STANDARD KEEPS RISING</p><h2 id="object-title">There is<br /><em>always another<br />level.</em></h2></div>
          <div className="voyage-cyclist__tunnel" aria-hidden="true"><span>ANOTHER LEVEL.</span></div>
          <AthleteModel athlete="cyclist" />
          <span className="voyage-cyclist__aperture" aria-hidden="true" />
        </div>
        </div>
        <PaceTrack />
      </section>
      <section className="voyage-paths" aria-label="Explore Voyage">
        <div className="voyage-section-index"><span>GO FURTHER / 003</span><span>THE WORK CONTINUES</span></div>
        <div className="voyage-paths__grid">
          <Link href="/in-progress" className="voyage-path"><span>01 / FOLLOW THE WORK</span><strong>In Progress</strong><p>Training, ideas, and the standards behind every decision.</p></Link>
          <Link href="/blog" className="voyage-path"><span>02 / READ THE THINKING</span><strong>Blog</strong><p>On ambition, discipline, and what it takes to keep evolving.</p></Link>
          <Link href="/collection/drop-01" className="voyage-path"><span>03 / THE COLLECTION</span><strong>Collection</strong><p>Considered pieces for those who expect more of themselves.</p></Link>
        </div>
      </section>
      <footer className="voyage-footer"><span>FOR THE FEW.</span><span>© VOYAGE SPORTS CLUB</span></footer>
    </main>
  );
}
