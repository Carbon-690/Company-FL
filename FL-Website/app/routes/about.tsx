import { useState, type ComponentPropsWithoutRef } from 'react';
import { Link } from 'react-router';
import { InkArrow } from '../components/StorefrontArtwork';
import { breadcrumbs, seoMeta } from '../lib/seo';
import styles from './about.module.css';

export const links = () => [
  { rel: 'preload', as: 'font', href: '/assets/fonts/dm-serif-display/regular.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/caveat/medium-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
];

export const meta = () => seoMeta({
  title: 'About Forever Link | Thoughtful Digital Gifts',
  description: 'Thoughtful, personalized digital gifts that turn your words, memories and feelings into a lasting connection. Discover the story behind Forever Link.',
  path: '/about',
  structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: 'About Forever Link', path: '/about' }])],
});

// The opening image can finish loading before the route hydrates.
function Illustration(props: ComponentPropsWithoutRef<'img'>) {
  const [missing, setMissing] = useState(false);
  return <img {...props} hidden={missing}
    ref={img => { if (img?.complete && !img.naturalWidth) setMissing(true); }}
    onError={() => setMissing(true)} onLoad={() => setMissing(false)} />;
}

function Rooftops() {
  return <section aria-labelledby="about-title" className={styles.rooftops} data-aura-section="connection">
    <picture className={styles.panorama}>
      <source media="(max-width: 700px) and (min-height: 521px), (max-width: 520px)" srcSet="/assets/about/jaipur-rooftops-mobile.webp" width="1254" height="1254" />
      <Illustration src="/assets/about/jaipur-rooftops.webp" width="2172" height="724" fetchPriority="high"
        alt="On two rooftops across Jaipur, he sends a gift and she hugs her phone to her heart." />
    </picture>
    <svg className={styles.kite} viewBox="0 0 136 174" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path stroke="#bb5c73" strokeWidth="1.45" d="M47 50C23 84 98 94 109 79C122 62 79 60 83 98S124 137 132 171" />
      <path fill="#df6282" d="M21 5 65 17 57 62 5 49Z" />
      <path fill="#f59ca7" d="M7 47 21 5 35 28 58 60Z" />
      <path fill="#eca23d" d="m30 32 13-4 9 11-15 4Z" />
      <g stroke="#773945" strokeWidth="1.65">
        <path d="M20 3 66 17 57 62 5 49 21 4M6 49Q11 13 66 18M20 4Q41 32 57 62M14 48l20 6" />
        <path stroke="#d58230" strokeWidth="3.1" d="M57 62Q72 62 69 57Q65 53 57 62Q49 68 55 71Q61 73 57 62" />
        <path stroke="#d6496b" strokeWidth="2.3" d="M60 63Q75 68 78 64M56 71l5 8" />
      </g>
    </svg>
    <svg className={styles.birds} viewBox="0 0 126 79" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M8 28q16 2 23 14Q33 27 49 20M28 38l3 5 3-7M72 9q10 1 15 10Q90 7 99 5M88 17l3-6M95 55q8 1 13 8 1-9 12-12" />
    </svg>
    <div className={styles.opening}>
      <p className={styles.label}>About Forever Link</p>
      <h1 id="about-title">A little closer,<br /> <em>even from afar.
        <svg viewBox="0 0 250 20" aria-hidden="true" fill="none" strokeLinecap="round">
          <path fill="#dd8795" d="M4 14Q125 -5 245 10 141 5 37 15l15-4-48 6Z" />
          <path stroke="#b95267" strokeWidth="1.6" d="M30 17Q129 4 234 11M8 14l27-4" />
        </svg>
      </em></h1>
      <p className={styles.lead}>We make digital gifts from your words, photos and the little things only you two remember.</p>
      <a href="#our-story" className={styles.read}>Our story
        <svg width="30" height="32" viewBox="0 0 30 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 3Q28 3 21 28m-8-10 8 11 7-11" />
        </svg>
      </a>
    </div>
  </section>;
}

function KiteStory() {
  const [birthday, setBirthday] = useState(false);
  return <figure className={styles.scene} data-birthday={birthday}>
    <div className={styles.drawings}>
      <Illustration src="/assets/about/pink-kite.webp" alt="Two little sisters laugh as a pink kite slips away."
        width="1000" height="914" loading="lazy" aria-hidden={birthday} />
      <Illustration src="/assets/about/birthday-kite.webp" alt="Years later, the older sister opens a birthday gift on her phone. There’s their pink kite."
        width="960" height="960" loading="lazy" aria-hidden={!birthday} />
    </div>
    <figcaption>
      <p id="kite-caption" aria-live="polite" aria-atomic="true">
        <span aria-hidden={birthday}>One rooftop, two sisters and a runaway kite.</span>
        <span aria-hidden={!birthday}>“Happy birthday, Di.<br /> I still owe you a pink kite.”</span>
      </p>
      <button type="button" className={styles.textLink} aria-controls="kite-caption" onClick={() => setBirthday(!birthday)}>
        {birthday ? 'Back to the rooftop' : 'Read her birthday wish'} <InkArrow />
      </button>
    </figcaption>
  </figure>;
}

export default function About() {
  return <div className={styles.page} data-paper-page>
    <Rooftops />
    <section className={styles.story} id="our-story" aria-labelledby="story-title">
      <div className={styles.storyText}>
        <p className={styles.label}>Our story</p>
        <h2 id="story-title">“You remembered.”</h2>
        <p>We built Forever Link for those two words. Opening a link from someone you love should feel like unwrapping a gift, one photo, message or song at a time.</p>
        <p>Imagine two sisters laughing as their pink kite slips away. What if it found its way back years later, on a birthday?</p>
      </div>
      <KiteStory />
    </section>

    <section className={styles.studio} aria-labelledby="studio-title">
      <div className={styles.imprint}>
        <Illustration width="340" height="340" loading="lazy" src="/assets/about/jaipur-stamp.webp" alt="" />
        <div>
          <h2 id="studio-title">From Jaipur, <em>with love.</em></h2>
          <p>Forever Link is run by Veer Pratap in Jaipur, India.</p>
          <Link to="/help#contact-support" className={styles.textLink}>Get in touch <InkArrow /></Link>
        </div>
      </div>
      <div className={styles.sharing}>
        <h3>Your gift, on your terms</h3>
        <p>In the Gift Store, you review your words and photos before paying. The gift link comes to you first. You choose when to share it.</p>
        <p>Anyone with the link can open your gift. If you set a PIN, they’ll need that too. <Link to="/privacy-policy.html#section-4">Gift privacy</Link></p>
      </div>
    </section>

    <section className={styles.invite} aria-labelledby="gifts-title">
      <h2 id="gifts-title">Who came <em>to mind?
        <svg viewBox="0 0 44 44" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" aria-hidden="true">
          <path d="M5 25 12 6m6 24 16-16m-9 25 16-3" />
        </svg>
      </em></h2>
      <p>Personalise a ready-made gift or work with a designer on your own idea.</p>
      <div className={styles.paths}>
        <Link to="/gifts" className={styles.primary}>Explore the Gift Store <InkArrow /></Link>
        <Link to="/custom" className={styles.textLink}>Plan a custom gift <InkArrow /></Link>
      </div>
    </section>
  </div>;
}
