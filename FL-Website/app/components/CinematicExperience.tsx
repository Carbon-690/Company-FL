import { useRef } from 'react';
import { Header } from './Header';
import { Hero } from './Hero';
import { RedThreadJourney } from './RedThreadJourney';
import { useCinematicScroll } from './useCinematicScroll';
import { useStackedTransition } from './useStackedTransition';
import { desktopMotionQuery } from './desktop-motion';
import styles from './CinematicExperience.module.css';

export function CinematicExperience() {
  const experience = useRef<HTMLDivElement>(null);
  const goToChapter = useCinematicScroll(experience);
  useStackedTransition(experience);

  return <div ref={experience} className={styles.experience} data-cinematic-experience data-motion="static" suppressHydrationWarning>
    {/* Establish the existing pinned layout before paint, rather than moving
        the whole story during hydration. No-JS and reduced-motion stay static. */}
    <script dangerouslySetInnerHTML={{ __html: `if (window.matchMedia(${JSON.stringify(desktopMotionQuery)}).matches && innerHeight >= 570 && parseFloat(getComputedStyle(document.documentElement).fontSize) <= 23) document.currentScript.parentElement.dataset.motion = 'cinematic';` }} />
    <Header cinematic />
    <div className={styles.snapStops} aria-hidden="true" data-snap-stops>
      <div className={`${styles.snapStop} ${styles.heroSnap}`} />
      <div className={`${styles.snapStop} ${styles.heroReadingSnap}`} />
      {Array.from({ length: 5 }, (_, index) => <div
        key={index}
        className={`${styles.snapStop} ${index === 4 ? styles.lastSnap : ''}`}
        style={{ top: `calc(var(--cinematic-snap-start) + ${index} * var(--cinematic-snap-viewport))` }}
      />)}
    </div>
    <div className={styles.introTrack} data-intro-track>
      <div className={styles.introStage}>
        <div className={styles.heroLayer} data-hero-layer>
          <div className={styles.headerSpace} aria-hidden="true" />
          <Hero cinematic />
        </div>
      </div>
    </div>
    <RedThreadJourney onChapterChange={goToChapter} />
  </div>;
}
