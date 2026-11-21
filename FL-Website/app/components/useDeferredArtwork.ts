import { useEffect, type RefObject } from 'react';

/** Request each artwork group when it approaches the viewport, including after a deep link. */
export function useDeferredArtwork(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const groups = section.querySelectorAll('[data-artwork-observe]');
    const load = (group: Element) => {
      group.querySelectorAll<HTMLElement | SVGElement>('[data-artwork-src]').forEach(image => {
        if (image instanceof HTMLImageElement && image.dataset.artworkSrcset) image.srcset = image.dataset.artworkSrcset;
        image.setAttribute(image instanceof SVGImageElement ? 'href' : 'src', image.dataset.artworkSrc!);
      });
    };
    if (!('IntersectionObserver' in window)) {
      groups.forEach(load);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        load(entry.target);
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '300px 0px' });
    groups.forEach(group => observer.observe(group));
    return () => observer.disconnect();
  }, [root]);
}
