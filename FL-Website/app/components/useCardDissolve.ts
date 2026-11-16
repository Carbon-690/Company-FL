import { useEffect, type RefObject } from 'react';

const palettes = new Map<string, string[]>();

function artworkColors(image: HTMLImageElement | null): string[] {
  if (!image) return [];
  const cached = palettes.get(image.src);
  if (cached) return cached;
  if (!image.complete || !image.naturalWidth) return [];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d');
  if (!context) return [];
  let pixels: Uint8ClampedArray;
  try {
    context.drawImage(image, 0, 0, 32, 32);
    pixels = context.getImageData(0, 0, 32, 32).data;
  } catch {
    // Artwork stays usable if a remote image does not permit canvas sampling.
    palettes.set(image.src, []);
    return [];
  }
  const buckets = new Map<string, { count: number; rgb: number[] }>();
  for (let i = 0; i < pixels.length; i += 4) {
    const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]];
    if (pixels[i + 3] < 160 || Math.max(...rgb) - Math.min(...rgb) < 30) continue;
    const key = rgb.map(channel => Math.round(channel / 40)).join(',');
    const bucket = buckets.get(key) ?? { count: 0, rgb: [0, 0, 0] };
    bucket.count++;
    rgb.forEach((channel, index) => { bucket.rgb[index] += channel; });
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()].sort((a, b) => b.count - a.count)
    .map(bucket => bucket.rgb.map(channel => Math.round(channel / bucket.count)));
  const first = ranked[0] ?? [196, 12, 50];
  const second = ranked.find(rgb => rgb.reduce((sum, channel, i) => sum + Math.abs(channel - first[i]), 0) > 100) ?? first;
  const colors = [first, second].map(rgb => `rgb(${rgb.join(' ')})`);
  palettes.set(image.src, colors);
  return colors;
}

export function useCardDissolve(
  controlsRef: RefObject<HTMLDivElement | null>,
  lineRef: RefObject<HTMLSpanElement | null>,
  catalogueKey: string,
) {
  useEffect(() => {
    // Sticky controls cover cards normally on touch; per-card masks and canvas
    // color sampling are reserved for the desktop dissolve effect.
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const controls = controlsRef.current;
    const line = lineRef.current;
    const section = controls?.closest<HTMLElement>('#store');
    if (!controls || !line || !section) return;
    const panels = [...section.querySelectorAll<HTMLElement>('[data-gift], [data-store-empty]')];
    const sequence = section.closest<HTMLElement>('[data-spatial-sequence]');
    const spacer = sequence?.querySelector<HTMLElement>('[data-spatial-spacer]');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previousTime = 0;
    let cleared = false;
    const contributions = panels.map(() => 0);
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    const smooth = (value: number) => value * value * (3 - 2 * value);
    const clear = () => {
      if (!cleared) {
        panels.forEach(panel => panel.style.removeProperty('--card-absorb-edge'));
        line.style.opacity = '0';
        contributions.fill(0);
        cleared = true;
      }
      previousTime = 0;
    };
    const update = (time: number) => {
      frame = 0;
      const sectionBounds = section.getBoundingClientRect();
      if (sectionBounds.bottom < 0 || sectionBounds.top > window.innerHeight) { clear(); return; }
      const arrived = !sequence || !spacer || window.scrollY >= sequence.getBoundingClientRect().top + window.scrollY + spacer.offsetHeight - 1;
      if (!arrived) { clear(); return; }
      cleared = false;
      const boundary = controls.getBoundingClientRect().bottom;
      const geometry = panels.map(panel => panel.getBoundingClientRect());
      const follow = motion.matches ? 1 : 1 - Math.exp(-Math.min(previousTime ? time - previousTime : 16, 64) / 85);
      previousTime = time;
      let settling = false;
      const segments: { colors: string[]; weight: number }[] = [];
      panels.forEach((panel, index) => {
        const edge = Math.max(0, boundary - geometry[index].top);
        // Clip immediately at the collision edge, then feather the visible panel
        // below it. The controls never need an opaque backing panel.
        if (edge > 0) panel.style.setProperty('--card-absorb-edge', `${edge}px`);
        else panel.style.removeProperty('--card-absorb-edge');
        const target = smooth(clamp(edge / geometry[index].height));
        const difference = target - contributions[index];
        contributions[index] = Math.abs(difference) < .001 ? target : contributions[index] + difference * follow;
        settling ||= Math.abs(difference) >= .001;
        if (panel.hasAttribute('data-gift') && contributions[index] > .001) {
          const colors = artworkColors(panel.querySelector('img'));
          if (colors.length) segments.push({ colors, weight: contributions[index] });
        }
      });
      const total = segments.reduce((sum, segment) => sum + segment.weight, 0);
      let position = 0;
      const stops = ['transparent 0%'];
      segments.forEach(({ colors, weight }) => {
        const width = weight / total * 92;
        stops.push(`${colors[0]} ${4 + position}%`, `${colors[1]} ${4 + position + width}%`);
        position += width;
      });
      stops.push('transparent 100%');
      line.style.backgroundImage = total ? `linear-gradient(90deg, ${stops.join(', ')})` : 'none';
      line.style.opacity = motion.matches ? '0' : String(smooth(clamp(total * 2)) * .9);
      if (settling) frame = requestAnimationFrame(update);
      else previousTime = 0;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const revealFocusedCard = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      const card = target.closest<HTMLElement>('[data-gift], [data-store-empty]');
      if (card && target.matches(':focus-visible') && card.getBoundingClientRect().top < controls.getBoundingClientRect().bottom) {
        window.scrollBy({ top: card.getBoundingClientRect().top - controls.getBoundingClientRect().bottom - 20, behavior: 'instant' });
      }
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(section);
    observer.observe(controls);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    section.addEventListener('load', schedule, true);
    section.addEventListener('focusin', revealFocusedCard);
    motion.addEventListener('change', schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      section.removeEventListener('load', schedule, true);
      section.removeEventListener('focusin', revealFocusedCard);
      motion.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
      clear();
    };
  }, [controlsRef, lineRef, catalogueKey]);
}
