import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useHeroInk } from './useHeroInk';
import styles from './Hero.module.css';

function GiftNote() {
  const details = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const note = useRef<HTMLElement>(null);
  const revealScroll = useRef<{ from: number; to: number } | null>(null);

  function dismiss() {
    details.current!.open = false;
    trigger.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    const letter = details.current!;
    function outside(event: Event) {
      if (letter.open && !letter.contains(event.target as Node)) {
        revealScroll.current = null;
        letter.open = false;
      }
    }
    function escape(event: KeyboardEvent) {
      if (letter.open && event.key === 'Escape') dismiss();
    }
    document.addEventListener('click', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('click', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  function onToggle() {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    if (!details.current?.open) {
      // Only undo our own reveal scroll. Leave manual scrolling and navigation alone.
      const scroll = revealScroll.current;
      if (scroll && Math.abs(window.scrollY - scroll.to) < 2) {
        window.scrollTo({ top: scroll.from, behavior });
      }
      revealScroll.current = null;
      return;
    }
    const overflow = note.current!.getBoundingClientRect().bottom + 16 - window.innerHeight;
    if (overflow > 0) {
      const from = window.scrollY;
      revealScroll.current = { from, to: from + overflow };
      window.scrollBy({ top: overflow, behavior });
    }
  }

  return <details className={styles.letter} ref={details} onToggle={onToggle}>
    <summary className={styles.seal} ref={trigger}>
      <span className={styles.hint}><span>Open note</span><span>Close note</span></span>
      <svg className={styles.heart} aria-hidden="true" viewBox="0 0 60 50">
        <path pathLength="1" d="M38 45C32 40 8 34 6 21 4 8 19 8 27 22 26 14 29 1 37 3c13 4 5 25 1 40-1 3-1 4-2 4" />
        <path pathLength="1" d="M10 15C14 10 23 17 27 23M37 5c9 4 5 19 3 25" />
      </svg>
    </summary>
    <aside className={styles.note} ref={note} aria-label="A note for you">
      <div className={styles.sheet}>
        <p>You don't need a special day<br />to make someone feel special. <span>Maybe today is a good day<br />to surprise them.</span></p>
        <svg className={styles.flourish} viewBox="0 0 100 30" aria-hidden="true">
          <path d="M2 23Q21 19 41 21C69 25 62 2 54 8L50 14C48 3 34 4 40 15Q45 26 51 26Q58 19 98 20M41 15Q43 21 51 25" />
        </svg>
        <button type="button" className={styles.close} aria-label="Dismiss note" onClick={dismiss}>
          <svg viewBox="0 0 20 20" width="18" height="18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="M4 4l12 12m0-12L4 16" />
          </svg>
        </button>
      </div>
    </aside>
  </details>;
}

export function Hero() {
  const hero = useRef<HTMLElement>(null);
  useHeroInk(hero);
  return <section ref={hero} className={styles.hero} aria-labelledby="hero-title" data-aura-section="hero">
    <div className={styles.content} data-hero-copy>
      <p className={styles.eyebrow}>
        <svg viewBox="0 0 63 16" width="63" height="16" aria-hidden="true">
          {/* The irregular diamonds follow the woven pattern on the scarf. */}
          <path fill="#d46368" d="M0 8 7 1l2 1 5 6-7 7Z" />
          <path fill="#6b9075" d="m16 8 7-8 7 7-1 2-6 6Z" />
          <path fill="#dd913a" d="m32 8 7-7 7 7-7 8-6-6Z" />
          <path fill="#9f6b90" d="m48 8 7-8 8 8-7 7-2-1Z" />
        </svg>
        Personalised digital gifts
      </p>
      <h1 className={styles.title} id="hero-title">
        <span>Make a moment</span>{' '}
        <span>last <em>forever.<svg viewBox="0 0 270 24" aria-hidden="true">
          <path fill="#d88999" d="M2 17Q97 1 194 7l-9 1q52 0 83 6Q137 7 12 21l75-10Z" />
          <path fill="none" stroke="#bf636e" strokeWidth="1.5" d="M35 22Q133 5 258 16M13 16l38-5" />
        </svg></em></span>
      </h1>
      <p className={styles.description}>Turn your words, photos and memories into a gift you can share with one link.</p>
      <div className={styles.buttons}>
        <Link className={styles.primary} to="/gifts">
          <svg className={styles.wash} aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 200 60">
            <path fill="#e9a88f" d="m6 7 192-3 1 52q-92 3-192 3Z" />
            <path stroke="#77203f" strokeWidth="1.5" strokeLinejoin="round"
              d="M3 3q109-2 193 0l-1 52q-83-2-194 1Z" />
            <path fill="none" stroke="#a74964" strokeWidth="1.5" d="M6 3l38-2m149 27v26" />
          </svg>
          Create a gift
          <svg className={styles.arrow} viewBox="0 0 28 18" aria-hidden="true">
            <path d="M2 10Q14 8 26 9M17 2l9 7-10 7" />
          </svg>
        </Link>
        <Link className={styles.secondary} to="/#discover" state={{ fromHero: true }}>
          How it works
          <svg className={styles.arrow} viewBox="0 0 26 28" aria-hidden="true">
            <path d="M6 3Q5 19 20 22M11 25l10-3-3-10" />
          </svg>
        </Link>
      </div>
    </div>
    <div className={styles.artWrap} data-hero-art>
      <img className={styles.art} src="/images/forever-link-couple.jpeg" width="736" height="981" alt="A couple sharing a smile, dressed in rose, cream and a diamond-patterned scarf." fetchPriority="high" />
      <GiftNote />
    </div>
    <svg className={styles.thread} aria-hidden="true">
      <path pathLength="100" />
      <path pathLength="100" />
    </svg>
  </section>;
}
