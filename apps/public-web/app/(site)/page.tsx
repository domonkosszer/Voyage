import Link from "next/link";
import "../voyage-motion.css";
import { HeroScroll } from "../../components/visuals/HeroScroll";
import { AthleteModel } from "../../components/visuals/AthleteModel";
import { CampaignMotion } from "../../components/visuals/CampaignMotion";
import { ColdTrackScene } from "../../components/visuals/ColdTrackScene";

export default function HomePage() {
  return (
    <main className="voyage-home voyage-home--monolith">
      <HeroScroll />
      <CampaignMotion />

      {/* ACT 2: SCHWARZES NICHTS (3D Runner) */}
      <section
        id="discover"
        data-scene="runner"
        className="voyage-discover voyage-campaign"
        aria-labelledby="discover-title"
      >
        <div className="voyage-discover__stage voyage-campaign__stage">
          <div className="voyage-discover__mist" aria-hidden="true" />
          <h2 id="discover-title" className="voyage-runner__headline">
            <span>There is</span>
            <span>more to</span>
            <span>find out.</span>
          </h2>
          <AthleteModel athlete="runner" />
          <div className="voyage-discover__content">
            <p className="voyage-discover__copy">
              For those who refuse to settle, every achievement reveals another standard. The work continues.
            </p>
            <Link className="voyage-text-link" href="/about">
              THE STORY BEHIND VOYAGE
            </Link>
          </div>
          <div className="voyage-runner__lightveil" aria-hidden="true" />
        </div>
      </section>

      {/* ACT 3: KALTE WEISSE WEITE (3D Cyclist) */}
      <section
        data-scene="cyclist"
        className="voyage-object voyage-campaign"
        aria-labelledby="object-title"
      >
        <div className="voyage-object__stage voyage-campaign__stage">
          <h2 id="object-title" className="voyage-cyclist__headline">
            There is
            <br />
            <em>always another</em>
            <br />
            level.
          </h2>
          <AthleteModel athlete="cyclist" />
          <div className="voyage-cyclist__darkveil" aria-hidden="true" />
        </div>
      </section>

      {/* ACT 4: THE COLD TRACK (3D WebGL Kinetic Track) */}
      <ColdTrackScene />

      {/* ACT 5: STILLES FINALE */}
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

      <footer className="voyage-footer">
        <span>FOR THE FEW.</span>
        <span>© VOYAGE SPORTS CLUB</span>
      </footer>
    </main>
  );
}
