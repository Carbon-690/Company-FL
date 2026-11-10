import { useRef, type ReactNode } from 'react';
import { useDeferredArtwork } from './useDeferredArtwork';
import styles from './RedThreadJourney.module.css';

type Chapter = {
  id: string;
  label: string;
  title: ReactNode;
  description: ReactNode;
  image: string;
  deliveryNote?: boolean;
};

const chapters: Chapter[] = [
  {
    id: 'feeling',
    label: 'Feeling',
    title: <>Have something<br />{' '}<span className={styles.accentLine}>in <em>heart.</em></span></>,
    description: <>A thought, a memory, a simple<br />{' '}“I'm thinking of you.”<br />{' '}Every meaningful gift begins<br />{' '}with a feeling.</>,
    image: 'scene-01-feeling.webp',
  },
  {
    id: 'discovery',
    label: 'Discovery',
    title: <>Discover the<br />{' '}<span className={styles.accentLine}>relevant <em>artefact.</em></span></>,
    description: 'Find a digital gift that feels right for your moment. Choose a starting point that speaks to you.',
    image: 'scene-02-discovery.webp',
  },
  {
    id: 'personalization',
    label: 'Personalization',
    title: <>Personalize<br />{' '}<span className={styles.accentLine}>it for <em>you.</em></span></>,
    description: 'Make it personal with the words, photos or other elements supported by your chosen gift. Review your details before checkout.',
    image: 'scene-03-personalization.webp',
  },
  {
    id: 'delivery',
    label: 'Delivery',
    title: <>Delivered<br />{' '}<span className={styles.accentLine}>to <em>you.</em></span></>,
    description: "Once your gift is prepared and delivered to you, share its unique link or QR code whenever you're ready.",
    image: 'scene-04-delivery-ready-v3.webp',
    deliveryNote: true,
  },
  {
    id: 'connection',
    label: 'Connection',
    title: <>Share the QR or link<br />{' '}<span className={styles.accentLine}>to your <em>loved one.</em></span></>,
    description: 'Send it when the moment feels right. Near or far, let your gift — and your feelings — find their way.',
    image: 'scene-05-connection.webp',
  },
];

function DeliveryNote() {
  return <div className={styles.deliveryNote}>
    <span className={styles.deliveryIcon} aria-hidden="true" />
    <span>Expected within 15 minutes<br />{' '}for standard paid gifts.</span>
  </div>;
}

function StoryScene({ index }: { index: number }) {
  const chapter = chapters[index];
  return <li className={styles.scene} data-story-scene data-index={index} data-aura-section={chapter.id}>
    <div className={styles.sceneCopy} data-scene-copy>
      <span className={styles.sceneNumber} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      <h2 className={styles.heading}>{chapter.title}</h2>
      <p className={styles.description}>{chapter.description}</p>
      {chapter.deliveryNote && <DeliveryNote />}
    </div>
    <div className={styles.sceneArt} data-scene-art aria-hidden="true">
      <img data-artwork-src={`/assets/story/${chapter.image}`} width="1536" height="1024" alt="" decoding="async" />
      <noscript><img src={`/assets/story/${chapter.image}`} width="1536" height="1024" alt="" loading="lazy" decoding="async" /></noscript>
    </div>
  </li>;
}

export function RedThreadJourney({ onChapterChange }: { onChapterChange?: (index: number) => void }) {
  const section = useRef<HTMLElement>(null);
  useDeferredArtwork(section, '[data-hero-art] img');
  return <section ref={section} id="discover" className={styles.surface} aria-label="The Red Thread Journey">
    <div className={styles.track} data-story-track>
      <span className={styles.storyStart} data-story-start aria-hidden="true" />
      <div className={styles.stage} data-story-stage>
        <ol className={styles.chapters} role="list">
          {chapters.map((chapter, index) => <StoryScene key={chapter.id} index={index} />)}
        </ol>
        <div className={styles.chapterProgress} aria-hidden="true"><span data-chapter-progress /></div>
        <nav className={styles.chapterNav} aria-label="Story chapters">
          {chapters.map((chapter, index) => <button key={chapter.id} type="button" data-chapter-control={index} data-chapter-label={chapter.label} aria-label={`Go to chapter ${index + 1}: ${chapter.label}`} aria-current={index === 0 ? 'true' : 'false'} onClick={() => onChapterChange?.(index)}>{String(index + 1).padStart(2, '0')}</button>)}
        </nav>
        <div hidden data-mobile-chapter-nav>
          {/* The scroll controller keeps this value synchronized; numbered
              buttons now provide navigation at every viewport. */}
          <input type="range" min="1" max={chapters.length} step="1" defaultValue="1" aria-label="Story chapter" aria-valuetext="Step 1 of 5: Feeling" data-chapter-range tabIndex={-1} />
        </div>
      </div>
    </div>
  </section>;
}
