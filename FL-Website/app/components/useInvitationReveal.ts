import { useEffect, type RefObject } from 'react';

function observeTouchEntrances(boundary: HTMLElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches
    || CSS.supports('(view-timeline: --invitation block) and (animation-timeline: --invitation) and (animation-range: entry 0% entry 100%)')) return;

  const sections = boundary.querySelectorAll('[data-invitation-intro], [data-custom-invitation], #faq-help');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      // Skip a restored position or direct link where the reader is already here.
      if (entry.boundingClientRect.top > window.innerHeight * .35) {
        entry.target.setAttribute('data-entered', '');
      }
    }
  }, { rootMargin: '0px 0px -72px 0px' });
  sections.forEach(section => observer.observe(section));

  // Sample only the departing invitation. A short screen must show its
  // last line before the exit starts, even with large system text.
  const intro = boundary.querySelector<HTMLElement>('[data-invitation-intro]');
  const closing = new IntersectionObserver(([entry]) => {
    if (!intro || !entry.rootBounds) return;
    if (entry.boundingClientRect.bottom >= entry.rootBounds.bottom) {
      intro.removeAttribute('data-closing');
      return;
    }
    const header = parseFloat(getComputedStyle(intro).scrollMarginTop) || 0;
    const travel = Math.min(entry.boundingClientRect.height, entry.rootBounds.height - header);
    const remaining = entry.boundingClientRect.bottom - header;
    const progress = Math.min(1, (1 - remaining / travel - .02) / .89);
    intro.toggleAttribute('data-closing', progress > 0);
    if (progress > 0) {
      const eased = progress * progress * (3 - 2 * progress);
      intro.style.setProperty('--chapter-exit', String(eased));
    }
  }, { threshold: Array.from({ length: 61 }, (_, i) => i / 60) });
  if (intro) closing.observe(intro);
  return () => {
    observer.disconnect();
    closing.disconnect();
    intro?.removeAttribute('data-closing');
    intro?.style.removeProperty('--chapter-exit');
    sections.forEach(section => section.removeAttribute('data-entered'));
  };
}

export function useInvitationReveal(boundaryRef: RefObject<HTMLElement | null>, desktopMotion: boolean) {
  useEffect(() => {
    const boundary = boundaryRef.current;
    if (!boundary || !('IntersectionObserver' in window)) return;
    if (!desktopMotion) return observeTouchEntrances(boundary);
    const intro = boundary.querySelector<HTMLElement>('[data-invitation-intro]');
    const lines = intro?.querySelectorAll<HTMLElement>('[data-invitation-reveal]');
    if (!intro || !lines?.length) return;

    const animations: Animation[] = [];
    const observer = new IntersectionObserver(([entry]) => {
      // Finish immediately on a jump past the copy or a fast scroll to the links.
      if (entry.boundingClientRect.top < 0 || intro.matches(':focus-within')) {
        finish();
        return;
      }
      if (!entry.isIntersecting || animations.length) return;
      if (!intro.closest('[data-stack-enabled="true"]')) {
        observer.disconnect();
        return;
      }
      lines.forEach((target, index) => {
        const isAction = target instanceof HTMLAnchorElement;
        animations.push(target.animate(
          [
            { opacity: 0, filter: `blur(${isAction ? 2 : 6}px)`, translate: `0 ${isAction ? 4 : 8}px` },
            { opacity: 1, filter: 'blur(0)', translate: '0 0' },
          ],
          { duration: index === 2 ? 2000 : 1600, delay: index * 180, easing: 'cubic-bezier(.25, .6, .3, 1)', fill: 'backwards' },
        ));
      });
    }, { rootMargin: '0px 0px 48px 0px' });

    const finish = () => {
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
    };
    intro.addEventListener('focusin', finish);
    observer.observe(lines[0]);
    return () => {
      intro.removeEventListener('focusin', finish);
      finish();
    };
  }, [boundaryRef, desktopMotion]);
}
