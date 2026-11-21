import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { desktopMotionQuery } from './desktop-motion';
import styles from './SpatialTransition.module.css';

type SpatialItem = {
  x: number;
  y: number;
  start: number;
  text?: string;
  image?: string;
  accent?: boolean;
};

// A decorative interpretation of the reference's staggered depth grid.
const items: SpatialItem[] = [
  { x: 10, y: 18, start: .06, text: 'Words' },
  { x: 31, y: 18, start: .24, image: '/assets/store/gift-2-ivory-v2.webp' },
  { x: 60, y: 16, start: .12, text: 'Photos', accent: true },
  { x: 87, y: 21, start: .35, image: '/assets/store/gift-4.webp' },
  { x: 16, y: 40, start: .30, image: '/assets/store/gift-1.webp' },
  { x: 36, y: 37, start: .08, text: 'Love', accent: true },
  { x: 69, y: 39, start: .28, text: 'Music' },
  { x: 88, y: 47, start: .14, text: 'Reveal', accent: true },
  { x: 10, y: 65, start: .16, text: 'Letter' },
  { x: 30, y: 67, start: .38, text: 'Playful', accent: true },
  { x: 69, y: 68, start: .05, image: '/assets/store/gift-3.webp' },
  { x: 87, y: 73, start: .27, text: 'Timeline' },
  { x: 17, y: 87, start: .42, text: 'Photos' },
  { x: 40, y: 86, start: .16, image: '/assets/store/gift-5.webp' },
  { x: 64, y: 85, start: .36, text: 'Words', accent: true },
  { x: 88, y: 88, start: .08, text: 'Love' },
];

export function SpatialTransition({ children }: { children: ReactNode }) {
  const sequence = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = sequence.current;
    if (!root) return;
    const desktopMotion = window.matchMedia(desktopMotionQuery);
    let disposed = false;
    let requested = false;
    let cleanup: (() => void) | undefined;

    const syncMotion = () => {
      // Match the server's holding space before the bundle finishes loading.
      root.dataset.spatialMotion = desktopMotion.matches ? 'animated' : 'native';
      if (!desktopMotion.matches || requested) return;
      requested = true;
      void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
        if (disposed) return;
        gsap.registerPlugin(ScrollTrigger);
        const media = gsap.matchMedia();
        media.add(desktopMotionQuery, () => {
          const itemBlur = 'blur(5px)';
          const clearBlur = 'blur(0px)';
          const decoration = root.querySelector<HTMLElement>('[data-spatial-transition]')!;
          const arrival = root.querySelector<HTMLElement>('[data-spatial-arrival]')!;
          const spacer = root.querySelector<HTMLElement>('[data-spatial-spacer]')!;
          root.dataset.spatialMotion = 'animated';
          const timeline = gsap.timeline({
            // The arrival finishes exactly where its sticky holding space ends.
            scrollTrigger: {
              trigger: decoration,
              start: 'top bottom',
              end: () => root.getBoundingClientRect().top + window.scrollY + spacer.getBoundingClientRect().height,
              scrub: true,
              invalidateOnRefresh: true,
            },
          });
          root.querySelectorAll<HTMLElement>('[data-spatial-item]').forEach(item => {
            const start = Number(item.dataset.spatialStart);
            timeline.fromTo(item, { z: -850, opacity: 0, filter: itemBlur },
              { z: 0, opacity: 1, filter: clearBlur, duration: .22, ease: 'none' }, start);
            timeline.to(item, { z: 650, opacity: 0, filter: itemBlur, duration: .22, ease: 'none' }, start + .22);
          });
          const focal = root.querySelector<HTMLElement>('[data-spatial-focal]');
          if (focal) {
            timeline.fromTo(focal, { z: -650, opacity: 0, filter: itemBlur },
              { z: 0, opacity: 1, filter: clearBlur, duration: .3, ease: 'none' }, .16);
            timeline.to(focal, { z: 430, opacity: 0, filter: itemBlur, duration: .3, ease: 'none' }, .46);
          }
          timeline.fromTo(arrival, { z: -1400, opacity: 0, filter: 'blur(14px)' },
            { z: 0, opacity: 1, filter: clearBlur, duration: .7, ease: 'none' }, .3);

          // Keyboard navigation and direct links should land on clear, usable
          // content even when they skip the decorative approach.
          const finishArrival = () => {
            const trigger = timeline.scrollTrigger;
            if (trigger && window.scrollY < trigger.end - 1) {
              window.scrollTo({ top: Math.ceil(trigger.end), behavior: 'instant' });
              ScrollTrigger.update();
            }
          };
          const revealFocus = (event: FocusEvent) => {
            // A pointer click must keep its target still between down and up.
            if ((event.target as HTMLElement).matches(':focus-visible')) finishArrival();
          };
          const alignHash = () => {
            const target = document.getElementById(location.hash.slice(1));
            if (target && arrival.contains(target)) finishArrival();
          };
          arrival.addEventListener('focusin', revealFocus);
          window.addEventListener('hashchange', alignHash);
          ScrollTrigger.refresh();
          alignHash();
          if (arrival.contains(document.activeElement)) finishArrival();
          // Async reviews and catalogue results can change the holding range.
          let refreshFrame = 0;
          const resize = new ResizeObserver(() => {
            cancelAnimationFrame(refreshFrame);
            refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
          });
          resize.observe(root);
          if (root.previousElementSibling) resize.observe(root.previousElementSibling);
          return () => {
            resize.disconnect();
            cancelAnimationFrame(refreshFrame);
            arrival.removeEventListener('focusin', revealFocus);
            window.removeEventListener('hashchange', alignHash);
            root.dataset.spatialMotion = 'native';
          };
        });
        cleanup = () => media.revert();
      }, () => { if (!disposed) root.dataset.spatialMotion = 'native'; });
    };
    syncMotion();
    desktopMotion.addEventListener('change', syncMotion);
    return () => {
      disposed = true;
      desktopMotion.removeEventListener('change', syncMotion);
      cleanup?.();
    };
  }, []);

  return <div ref={sequence} className={styles.sequence} data-spatial-sequence data-spatial-motion="pending">
    <div className={styles.transition} data-spatial-transition aria-hidden="true" inert>
      <div className={styles.stage} data-spatial-stage>
        {items.map((item, index) => <div key={index} className={`${styles.item} ${item.image ? styles.picture : styles.word} ${item.accent ? styles.accent : ''}`}
          data-spatial-item data-spatial-start={item.start} style={{ '--x': `${item.x}%`, '--y': `${item.y}%` } as CSSProperties}>
          {item.image ? <img src={item.image} alt="" width="300" height="300" loading="lazy" /> : item.text}
        </div>)}
        <div className={styles.focal} data-spatial-focal><span>A little something</span><strong>for every <em>feeling.</em></strong></div>
      </div>
    </div>
    <div className={styles.arrivalPin}>
      <div className={styles.arrival} data-spatial-arrival>{children}</div>
    </div>
    <div className={styles.spacer} data-spatial-spacer aria-hidden="true" />
  </div>;
}
