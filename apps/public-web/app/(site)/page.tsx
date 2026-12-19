import Link from "next/link";
import { HeroScroll } from "../../components/visuals/HeroScroll";
import { PaceTrack } from "../../components/visuals/PaceTrack";

export default function HomePage() {
  return (
    <main className="voyage-home">
      <HeroScroll />
      <section id="discover" className="voyage-discover" aria-labelledby="discover-title">
        <div className="voyage-section-index"><span>THE IDEA / 001</span><span>SCROLL TO CONTINUE ↓</span></div>
        <div className="voyage-discover__content">
          <p className="voyage-eyebrow">BEYOND WHAT IS EXPECTED</p>
          <h2 id="discover-title">There is more<br /><em>to find out.</em></h2>
          <p className="voyage-discover__copy">For those who refuse to settle, every achievement reveals another standard. The work continues.</p>
          <Link className="voyage-text-link" href="/about">THE STORY BEHIND VOYAGE <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="voyage-discover__aside" aria-hidden="true">NO FINAL<br />FORM.</div>
      </section>
      <section className="voyage-object" aria-labelledby="object-title">
        <div className="voyage-section-index"><span>THE WORK / 002</span><span>AN INTERACTIVE STUDY</span></div>
        <div className="voyage-object__intro"><p className="voyage-eyebrow">THE STANDARD KEEPS RISING</p><h2 id="object-title">There is<br /><em>always another<br />level.</em></h2></div>
        <PaceTrack />
      </section>
      <section className="voyage-paths" aria-label="Explore Voyage">
        <div className="voyage-section-index"><span>GO FURTHER / 003</span><span>THE WORK CONTINUES</span></div>
        <div className="voyage-paths__grid">
          <Link href="/in-progress" className="voyage-path"><span>01 / FOLLOW THE WORK</span><strong>In Progress</strong><p>Training, ideas, and the standards behind every decision.</p><span className="voyage-path__arrow" aria-hidden="true">↗</span></Link>
          <Link href="/blog" className="voyage-path"><span>02 / READ THE THINKING</span><strong>Blog</strong><p>On ambition, discipline, and what it takes to keep evolving.</p><span className="voyage-path__arrow" aria-hidden="true">↗</span></Link>
          <Link href="/collection/drop-01" className="voyage-path"><span>03 / THE COLLECTION</span><strong>Collection</strong><p>Considered pieces for those who expect more of themselves.</p><span className="voyage-path__arrow" aria-hidden="true">↗</span></Link>
        </div>
      </section>
      <footer className="voyage-footer"><Link href="/" aria-label="Voyage home">VOYAGE</Link><span>FOR THE FEW.</span><span>© VOYAGE SPORTS CLUB</span></footer>
    </main>
  );
}
