import Link from "next/link";
import { Globe, Instagram, Youtube } from "lucide-react";
import { SiteNav } from "../../../components/shell/SiteNav";
import { AboutExperience } from "./AboutExperience";
import "./about.css";

export const metadata = {
  title: "About — VOYAGE Sports Club",
  description: "The thinking behind Voyage Sports Club. Sport, movement and the pursuit of another level.",
};

const socials = [
  { href: "https://www.instagram.com/voyagesportsclub?igsh=ZHB4dWtsYzZqbW9m&utm_source=qr", label: "Instagram", Icon: Instagram },
  { href: "https://www.youtube.com", label: "YouTube", Icon: Youtube },
  { href: "https://voyagesportsclub.ch", label: "Website", Icon: Globe },
];

export default function AboutPage() {
  return (
    <>
      <SiteNav />
      <main className="about-page">
        <AboutExperience />
        <section className="about-intro" aria-labelledby="about-intro-title">
          <div className="about-index"><span>01 / THE STARTING BLOCK</span><span>THE IDEA</span></div>
          <div className="about-intro__body">
            <p className="about-kicker">WHO WE ARE</p>
            <h2 id="about-intro-title">Not a finish line.<br /><em>A way of moving.</em></h2>
            <div className="about-intro__lower">
              <div className="about-intro__mark" aria-hidden="true"><span>V</span><span>↗</span></div>
              <p>Voyage is a sports club built around movement, shared sessions and the pursuit of what comes next. We bring sport, the outdoors and ideas together — through events, stories and a point of view shaped by the work itself.</p>
            </div>
          </div>
        </section>
        <section className="about-lanes" aria-labelledby="about-lanes-title">
          <div className="about-index"><span>02 / BELOW THE SURFACE</span><span>THREE LANES, ONE DIRECTION</span></div>
          <div className="about-lanes__heading">
            <p className="about-kicker">WHAT MOVES US</p>
            <h2 id="about-lanes-title">The work<br /><em>beneath the work.</em></h2>
          </div>
          <AboutExperience lanes />
        </section>
        <section className="about-manifesto" aria-labelledby="about-manifesto-title">
          <div className="about-index"><span>03 / THE TURN</span><span>KEEP GOING</span></div>
          <div className="about-manifesto__content">
            <span className="about-manifesto__asterisk" aria-hidden="true">✳</span>
            <p className="about-kicker">THE STANDARD IS NOT STATIC</p>
            <h2 id="about-manifesto-title">You reach the wall.<br /><em>You turn.</em></h2>
            <p>There is always another length. Another question. Another level. That is why we keep showing up.</p>
          </div>
          <div className="about-manifesto__lines" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        </section>
        <section className="about-outro" aria-labelledby="about-outro-title">
          <div className="about-index"><span>04 / OUT OF THE WATER</span><span>THE WORK CONTINUES</span></div>
          <div className="about-outro__heading">
            <p className="about-kicker">GO FURTHER</p>
            <h2 id="about-outro-title">See you on<br /><em>the other side.</em></h2>
          </div>
          <div className="about-outro__grid">
            <Link href="/in-progress" className="about-outro__link"><span>01 / FOLLOW THE WORK</span><strong>In Progress</strong><span aria-hidden="true">↗</span></Link>
            <Link href="/blog" className="about-outro__link"><span>02 / READ THE STORIES</span><strong>Blog</strong><span aria-hidden="true">↗</span></Link>
            <div className="about-outro__connect"><span>03 / STAY CONNECTED</span><p>Runs, rides, sessions and pop-ups. If something is happening, you&apos;ll find it here.</p><div className="about-outro__socials">{socials.map(({ href, label, Icon }) => <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon size={19} strokeWidth={1.6} /></a>)}</div></div>
          </div>
        </section>
        <footer className="about-footer"><Link href="/">VOYAGE.</Link><span>FOR THE FEW.</span><span>© VOYAGE SPORTS CLUB</span></footer>
      </main>
    </>
  );
}
