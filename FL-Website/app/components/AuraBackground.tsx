import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import styles from './AuraBackground.module.css';

// Each cloud keeps its color; only its position, size and opacity change.
// This lets the browser composite the mesh without repainting gradients on scroll.
type Cloud = readonly [x: number, y: number, scale: number, opacity: number];
type Atmosphere = readonly [Cloud, Cloud, Cloud, Cloud];
const atmospheres = {
  hero: [[12, 20, 1, .60], [96, 72, 1.05, .60], [82, 94, .9, .52], [-6, 85, .8, .42]],
  feeling: [[17, 34, 1.05, .64], [96, 14, .9, .46], [83, 86, 1, .55], [2, 88, .9, .44]],
  discovery: [[86, 15, 1, .48], [8, 76, 1, .57], [91, 75, .95, .58], [7, 10, .85, .50]],
  personalization: [[10, 76, .95, .59], [92, 24, 1.05, .50], [69, 95, 1, .56], [7, 5, 1, .49]],
  delivery: [[84, 84, 1, .47], [11, 19, 1.1, .57], [96, 27, 1, .53], [-4, 83, .9, .55]],
  connection: [[14, 17, 1.05, .68], [94, 83, 1, .55], [78, 88, 1.05, .59], [3, 85, .85, .43]],
  reviews: [[88, 16, .95, .57], [2, 78, 1.05, .54], [85, 90, .95, .52], [4, 14, .95, .45]],
  storefront: [[5, 20, 1, .57], [93, 31, 1.1, .60], [72, 94, .9, .48], [10, 88, 1, .51]],
  invitation: [[12, 64, 1.05, .62], [98, 15, .9, .53], [80, 90, 1.05, .60], [0, 8, .9, .48]],
  'custom-invitation': [[8, 18, 1, .59], [98, 81, 1.05, .61], [75, 94, 1, .58], [-2, 85, .9, .50]],
  faq: [[15, 17, 1.1, .70], [98, 78, 1.05, .66], [78, 90, 1, .59], [-4, 82, .95, .51]],
  footer: [[7, 17, 1, .57], [92, 78, 1, .55], [81, 89, 1, .55], [0, 81, 1, .45]],
} satisfies Record<string, Atmosphere>;

type Palette = keyof typeof atmospheres;
type Stop = { at: number; palette: Palette };
const smooth = (value: number) => value * value * (3 - 2 * value);

/** A clipped copy of the shared aura, with an opaque base behind the cards. */
export function ReviewAuraBackdrop() {
  return <div className={styles.reviewMesh} data-review-aura aria-hidden="true">
    <div className={styles.reviewColors} data-review-aura-colors>
      {Array.from({ length: 4 }, (_, index) => <div key={index} className={styles.cloud} data-review-aura-blob />)}
    </div>
  </div>;
}

export function AuraBackground() {
  const mesh = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    const surface = mesh.current;
    if (!surface) return;
    const clouds = [...surface.querySelectorAll<HTMLElement>('[data-aura-blob]')];
    const reviewClouds = [...document.querySelectorAll<HTMLElement>('[data-review-aura-blob]')];
    const previousClouds = clouds.map(() => ({ transform: '', opacity: '' }));
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const experience = document.querySelector<HTMLElement>('[data-cinematic-experience]');
    let stops: Stop[] = [];
    let frame = 0;
    let dirty = true;
    let disposed = false;

    function measure() {
      const viewport = window.innerHeight;
      const cinematic = experience?.dataset.motion === 'cinematic';
      const storyStart = experience?.querySelector('[data-story-start]');
      const storyTop = (storyStart?.getBoundingClientRect().top ?? 0) + window.scrollY;
      stops = [];
      document.querySelectorAll<HTMLElement>('[data-aura-section]').forEach(section => {
        const palette = section.dataset.auraSection as Palette;
        if (!(palette in atmospheres)) return;
        const chapter = section.dataset.index;
        if (cinematic && chapter !== undefined && section.hasAttribute('data-story-scene')) {
          const index = Number(chapter);
          // Match the chapter dissolve: hold for 55%, then blend to the next.
          stops.push({ at: storyTop + index * viewport, palette });
          stops.push({ at: storyTop + (index + .55) * viewport, palette });
        } else if (cinematic && palette === 'hero') {
          stops.push({ at: 0, palette }, { at: Math.max(0, storyTop - viewport * .7), palette });
        } else {
          stops.push({ at: Math.max(0, section.getBoundingClientRect().top + window.scrollY - viewport * .35), palette });
        }
      });
      stops.sort((a, b) => a.at - b.at);
      dirty = false;
    }

    function draw() {
      frame = 0;
      if (disposed) return;
      if (dirty) measure();
      const auraMotion = preference.matches ? 'static' : 'scroll';
      if (surface!.dataset.auraMotion !== auraMotion) surface!.dataset.auraMotion = auraMotion;
      let from: Atmosphere = atmospheres.hero;
      let to: Atmosphere = from;
      let progress = 0;
      if (!preference.matches && stops.length) {
        const position = Math.max(0, window.scrollY);
        let index = 0;
        while (index < stops.length - 1 && position >= stops[index + 1].at) index++;
        const current = stops[index];
        const next = stops[Math.min(index + 1, stops.length - 1)];
        from = atmospheres[current.palette];
        to = atmospheres[next.palette];
        progress = smooth(Math.min(1, Math.max(0, (position - current.at) / Math.max(1, next.at - current.at))));
      }
      clouds.forEach((cloud, index) => {
        const values = from[index].map((value, component) => value + (to[index][component] - value) * progress);
        const transform = `translate3d(${values[0].toFixed(3)}vw, ${values[1].toFixed(3)}lvh, 0) scale(${values[2].toFixed(3)})`;
        const opacity = values[3].toFixed(3);
        const previous = previousClouds[index];
        if (transform === previous.transform && opacity === previous.opacity) return;
        // Both layers use the same viewport coordinates and scroll sample, so
        // the reviews backdrop matches the surrounding mesh at full reveal.
        [cloud, reviewClouds[index]].forEach(layer => {
          if (!layer) return;
          if (transform !== previous.transform) layer.style.transform = transform;
          if (opacity !== previous.opacity) layer.style.opacity = opacity;
        });
        previous.transform = transform;
        previous.opacity = opacity;
      });
    }

    function schedule() {
      if (!disposed && !frame) frame = window.requestAnimationFrame(draw);
    }
    function remeasure() { dirty = true; schedule(); }
    function onScroll() { if (!preference.matches) schedule(); }

    // Recompute only when layout changes; scrolling reads the cached timeline.
    const resize = new ResizeObserver(remeasure);
    document.querySelectorAll('main, footer').forEach(element => resize.observe(element));
    const motion = new MutationObserver(remeasure);
    if (experience) motion.observe(experience, { attributes: true, attributeFilter: ['data-motion'] });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', remeasure, { passive: true });
    window.addEventListener('pageshow', remeasure);
    window.addEventListener('load', remeasure, true);
    preference.addEventListener('change', remeasure);
    document.fonts.ready.then(() => { if (!disposed) remeasure(); });
    schedule();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      resize.disconnect();
      motion.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', remeasure);
      window.removeEventListener('pageshow', remeasure);
      window.removeEventListener('load', remeasure, true);
      preference.removeEventListener('change', remeasure);
    };
  }, [pathname]);

  return <div ref={mesh} className={styles.mesh} data-aura-background data-aura-motion="static" aria-hidden="true">
    {Array.from({ length: 4 }, (_, index) => <div key={index} className={styles.cloud} data-aura-blob />)}
  </div>;
}
