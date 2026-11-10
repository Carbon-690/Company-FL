import { useEffect, type RefObject } from 'react';

/** Give the visible hero the connection first; retain full-quality artwork below it. */
export function useDeferredArtwork(root: RefObject<HTMLElement | null>, heroSelector: string) {
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const hero = document.querySelector<HTMLImageElement>(heroSelector);
    let frame = 0;
    const onScroll = () => { if (window.scrollY > 0) load(); };
    const load = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        section.querySelectorAll<HTMLElement>('[data-artwork-src]').forEach(image => {
          image.setAttribute(image.tagName.toLowerCase() === 'image' ? 'href' : 'src', image.dataset.artworkSrc!);
        });
      });
      window.removeEventListener('scroll', onScroll);
    };
    if (!hero || hero.complete || window.scrollY > 0 || window.location.hash) load();
    else {
      hero.addEventListener('load', load, { once: true });
      hero.addEventListener('error', load, { once: true });
    }
    // A fast scroll, restored position or direct interaction takes precedence
    // over the loading order, so a visitor can go straight to later artwork.
    if (!frame) window.addEventListener('scroll', onScroll, { passive: true });
    section.addEventListener('pointerdown', load, { once: true, passive: true });
    section.addEventListener('focusin', load, { once: true });
    return () => {
      cancelAnimationFrame(frame);
      hero?.removeEventListener('load', load);
      hero?.removeEventListener('error', load);
      window.removeEventListener('scroll', onScroll);
      section.removeEventListener('pointerdown', load);
      section.removeEventListener('focusin', load);
    };
  }, [root, heroSelector]);
}
