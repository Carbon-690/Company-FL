import { breadcrumbs, seoMeta } from '../lib/seo';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import styles from './about.module.css';

export const links = () => [
  { rel: 'preload', as: 'font', href: '/assets/fonts/eb-garamond/regular-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/eb-garamond/italic-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
];

export const meta = () => seoMeta({
  title: 'About Forever Link | Thoughtful Digital Gifts',
  description: 'Thoughtful, personalized digital gifts that turn your words, memories and feelings into a lasting connection. Discover the story behind Forever Link.',
  path: '/about',
  structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: 'About Forever Link', path: '/about' }])],
});

function AboutIcon({ name, className = '' }: { name: string; className?: string }) {
  return <span aria-hidden="true" className={`${styles.icon} ${className}`} style={{ maskImage: `url('/assets/icons/phosphor/${name}-light.svg')` }} />;
}

export default function About() {
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const page = pageRef.current;
    if (!page || !('IntersectionObserver' in window)) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sections = [...page.querySelectorAll<HTMLElement>('[data-about-reveal]')];
    const reveal = (element: HTMLElement) => { element.dataset.revealed = 'true'; };
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        reveal(entry.target as HTMLElement);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -20px 0px' });

    sections.forEach(section => {
      if (preference.matches || section.getBoundingClientRect().top < window.innerHeight - 20) reveal(section);
      else observer.observe(section);
    });
    page.dataset.motionReady = 'true';
    const onPreferenceChange = () => {
      if (!preference.matches) return;
      sections.forEach(reveal);
      observer.disconnect();
    };
    const onFocus = (event: FocusEvent) => {
      const section = (event.target as HTMLElement).closest<HTMLElement>('[data-about-reveal]');
      if (section) { reveal(section); observer.unobserve(section); }
    };
    preference.addEventListener('change', onPreferenceChange);
    page.addEventListener('focusin', onFocus);
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', onPreferenceChange);
      page.removeEventListener('focusin', onFocus);
      delete page.dataset.motionReady;
      sections.forEach(section => { delete section.dataset.revealed; });
    };
  }, []);

  return <div ref={pageRef} className={styles.page}>
    <section className={styles.hero} aria-labelledby="about-title">
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}>About Forever Link</p>
        <h1 id="about-title">More Than Gifts —<br />A Way to Stay <em>Connected.</em></h1>
        <p className={styles.lead}>Forever Link is a digital gifting space for thoughtful, personalized gifts and greetings — created for life’s special moments, especially the ones you share with someone you love.</p>
      </div>
    </section>

    <section className={styles.story} aria-labelledby="our-story" data-about-reveal>
      <img className={styles.envelope} src="/assets/about/story-envelope.webp" alt="An envelope sealed with a red heart and a sprig of delicate flowers" width="850" height="386" />
      <h2 id="our-story"><span>Our</span> Story</h2>
      <p>Forever Link began with a simple belief — that the right words, memories and creative touches can keep people feeling closer, no matter the distance or time. It’s our way of turning your feelings into a meaningful digital gift you can personalize, share and cherish.</p>
    </section>

    <section className={styles.beliefs} aria-label="Our purpose, mission and values" data-about-reveal>
      <article className={styles.belief}>
        <AboutIcon name="heart" />
        <div><h2>Our Purpose</h2><p>To help you express your feelings<br className={styles.desktopBreak} /> in a more personal and lasting way.</p></div>
      </article>
      <article className={styles.belief}>
        <AboutIcon name="target" />
        <div><h2>Our Mission</h2><p>To create digital gifts that are thoughtful,<br className={styles.desktopBreak} /> beautiful and uniquely yours.</p></div>
      </article>
      <article className={styles.belief}>
        <AboutIcon name="sparkle" />
        <div><h2>Our Values</h2><p>Personalization <span>·</span> Thoughtfulness <span>·</span> Trust<br />Quality <span>·</span> Lasting Connections</p></div>
      </article>
    </section>

    <section className={styles.offerings} aria-labelledby="what-we-offer">
      <h2 id="what-we-offer" data-about-reveal>What We Offer</h2>
      <Link className={styles.offering} to="/gifts" data-about-reveal>
        <AboutIcon name="gift" className={styles.offerIcon} />
        <div><h3>Digital Gift Store</h3><p>A curated collection of ready-to-personalize digital gifts, created for special moments.</p></div>
      </Link>
      <Link className={styles.offering} to="/custom" data-about-reveal>
        <AboutIcon name="pencil-simple" className={styles.offerIcon} />
        <div><h3>Custom Orders</h3><p>Bring your unique idea to life with a personally crafted digital gift.</p></div>
      </Link>
      <article className={styles.offering} data-about-reveal>
        <AboutIcon name="users" className={styles.offerIcon} />
        <div><h3>Creator &amp; Developer Waitlists</h3><p>Be the first to know when our creator and developer programmes open.</p></div>
      </article>
    </section>
    <img className={styles.landscape} src="/assets/about/landscape-thread.webp" alt="" width="1536" height="160" loading="lazy" />
  </div>;
}
