import Link from "next/link";
import { Globe, Instagram, Youtube } from "lucide-react";
import { SiteNav } from "../../../components/shell/SiteNav";
import "./about.css";

export const metadata = {
  title: "About — VOYAGE Sports Club",
  description: "Who we are, what we do, and what is happening at Voyage Sports Club.",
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
        <section className="about-hero" aria-labelledby="about-title">
          <div className="about-hero__meta"><span>VOYAGE SPORTS CLUB</span><span>ABOUT / 001</span></div>
          <div className="about-hero__lanes" aria-hidden="true">
            <span /><span /><span /><span />
          </div>
          <div className="about-hero__title">
            <p>VOYAGE SPORTS CLUB</p>
            <h1 id="about-title">ABOUT<span className="about-hero__stop">.</span></h1>
          </div>
          <div className="about-hero__foot"><span>VOYAGE. FOR THE FEW.</span><a href="#who-are-we">SCROLL TO EXPLORE <span aria-hidden="true">↓</span></a></div>
        </section>

        <section className="about-chapter about-chapter--intro" id="who-are-we" aria-labelledby="about-who">
          <div className="about-chapter__index"><span>01 / VOYAGE SPORTS CLUB</span><span>WHO WE ARE</span></div>
          <div className="about-chapter__body">
            <h2 id="about-who">Who Are <em>We?</em></h2>
            <p>We’re a community built around sport, the outdoors and good energy, creating sessions, events and stories.</p>
          </div>
          <div className="about-chapter__end" aria-hidden="true"><span>01</span><span>VOYAGE.</span></div>
        </section>

        <section className="about-chapter about-chapter--dark" aria-labelledby="about-what">
          <div className="about-chapter__index"><span>02 / VOYAGE SPORTS CLUB</span><span>WHAT WE DO</span></div>
          <div className="about-chapter__body">
            <h2 id="about-what">What Do <em>We Do?</em></h2>
            <p>A mixture of design, lifestyle, movement and brand culture.</p>
          </div>
          <div className="about-chapter__end" aria-hidden="true"><span>02</span><span>VOYAGE.</span></div>
        </section>

        <section className="about-chapter about-chapter--join" aria-labelledby="about-join">
          <div className="about-chapter__index"><span>03 / VOYAGE SPORTS CLUB</span><span>SHOULD YOU JOIN?</span></div>
          <div className="about-chapter__body">
            <h2 id="about-join">Should You <em>Join?</em></h2>
            <p>nahh not really tbh just stay at home<br />stick to your old shit</p>
          </div>
          <div className="about-chapter__end" aria-hidden="true"><span>03</span><span>VOYAGE.</span></div>
        </section>

        <section className="about-chapter about-chapter--events" aria-labelledby="about-events">
          <div className="about-chapter__index"><span>04 / VOYAGE SPORTS CLUB</span><span>EVENTS</span></div>
          <div className="about-chapter__body">
            <h2 id="about-events">Events <em>&amp; Shit</em></h2>
            <p>Runs, rides, sessions, pop-ups, maybe a race, maybe just coffee.<br />If something’s happening, it’ll show up here.</p>
          </div>
          <div className="about-chapter__end" aria-hidden="true"><span>04</span><span>VOYAGE.</span></div>
        </section>

        <section className="about-last" aria-label="Follow Voyage">
          <div className="about-chapter__index"><span>05 / VOYAGE SPORTS CLUB</span><span>KEEP IN TOUCH</span></div>
          <div className="about-last__grid">
            <div className="about-last__blog">
              <span className="about-last__label">05 / BLOG</span>
              <Link href="/blog" className="about-last__blog-link">Blog <span aria-hidden="true">↗</span></Link>
              <p>Stay Up to date. There is more to find out.</p>
            </div>
            <div className="about-last__social">
              <span className="about-last__label">06 / SOCIALS</span>
              <h2>Socials</h2>
              <div className="about-last__social-links">
                {socials.map(({ href, label, Icon }) => <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon size={22} strokeWidth={1.6} /></a>)}
              </div>
            </div>
          </div>
        </section>
        <footer className="about-footer"><Link href="/">VOYAGE.</Link><span>FOR THE FEW.</span><span>© VOYAGE SPORTS CLUB</span></footer>
      </main>
    </>
  );
}
