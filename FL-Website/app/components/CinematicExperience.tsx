import { useRef } from 'react';
import { Header } from './Header';
import { Hero } from './Hero';
import { StoryOfTwo, scenes } from './StoryOfTwo';
import { useCinematicScroll } from './useCinematicScroll';
import { useStackedTransition } from './useStackedTransition';
import { desktopMotionQuery } from './desktop-motion';
import styles from './CinematicExperience.module.css';

export function CinematicExperience() {
  const experience = useRef<HTMLDivElement>(null);
  const { fromHero, ...story } = useCinematicScroll(experience);
  useStackedTransition(experience);

  return <div ref={experience} className={styles.experience} data-cinematic-experience data-motion="static" data-from-hero={fromHero || undefined} suppressHydrationWarning>
    {/* Establish the existing pinned layout before paint, rather than moving
        the whole story during hydration. No-JS and reduced-motion stay static. */}
    <script dangerouslySetInnerHTML={{ __html: `if (window.matchMedia(${JSON.stringify(desktopMotionQuery)}).matches && innerHeight >= 570 && parseFloat(getComputedStyle(document.documentElement).fontSize) <= 23) document.currentScript.parentElement.dataset.motion = 'cinematic';` }} />
    <Header cinematic />
    <div className={styles.snapStops} aria-hidden="true" data-snap-stops>
      <div className={`${styles.snapStop} ${styles.heroSnap}`} />
      <div className={`${styles.snapStop} ${styles.heroReadingSnap}`} />
      {scenes.map(({ id }, index) => <div
        key={id}
        className={`${styles.snapStop} ${index === scenes.length - 1 ? styles.lastSnap : ''}`}
        style={{ top: `calc(var(--cinematic-snap-start) + ${index} * var(--cinematic-snap-viewport))` }}
      />)}
    </div>
    <div className={styles.introTrack} data-intro-track>
      <div className={styles.introStage}>
        <div className={styles.heroLayer} data-hero-layer>
          <Hero />
        </div>
        <svg className={styles.paperEdge} aria-hidden="true" viewBox="0 0 184 42" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path pathLength="1" d="M3 26c20-13 44 15 75 2 18-8 10-21 2-18-11 5 8 19 16 23C96 26 112 8 102 6c-6-1-10 7-10 14 1 22 55-9 89 2" />
        </svg>
      </div>
    </div>
    <StoryOfTwo {...story} />
  </div>;
}
