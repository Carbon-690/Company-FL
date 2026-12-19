import { useLayoutEffect, type RefObject } from 'react';

/** Fold below the header and release both links at the bottom of the wrapping. */
export function useInvitationStack(boundaryRef: RefObject<HTMLDivElement | null>, desktopMotion: boolean) {
  // Size the closing section before the router restores the scroll position on Back.
  useLayoutEffect(() => {
    const boundary = boundaryRef.current;
    const stack = boundary?.querySelector<HTMLElement>('[data-invitation-stack]');
    const intro = boundary?.querySelector<HTMLElement>('[data-invitation-intro]');
    const custom = boundary?.querySelector<HTMLElement>('[data-custom-invitation]');
    const action = boundary?.querySelector<HTMLElement>('[data-invitation-action]');
    const header = document.querySelector<HTMLElement>('header[role="banner"]');
    const footer = document.getElementById('footer');
    if (!boundary || !stack || !intro || !custom || !action || !header || !footer) return;

    const clearMeasurements = () => {
      boundary.style.removeProperty('--invitation-stack-top');
      boundary.style.removeProperty('--invitation-custom-top');
      boundary.style.removeProperty('--invitation-scale-gap');
      footer.style.removeProperty('--invitation-rest');
    };
    if (!desktopMotion) {
      delete stack.dataset.stackEnabled;
      stack.style.removeProperty('--invitation-stack-progress');
      clearMeasurements();
      return;
    }

    let frame = 0;
    let cutoff = 0;
    let headerHeight = 0;
    let enabled = false;
    let disposed = false;
    let lastProgress = '';
    const update = () => {
      frame = 0;
      const distance = headerHeight - cutoff - boundary.getBoundingClientRect().top;
      header.toggleAttribute('data-invitation-pinned', enabled && distance >= 0 && distance < window.innerHeight - headerHeight);
      const fraction = enabled ? Math.max(0, Math.min(1, distance / 220)) : 0;
      const progress = fraction * fraction * (3 - 2 * fraction);
      const value = progress.toFixed(4);
      if (value !== lastProgress) {
        stack.style.setProperty('--invitation-stack-progress', value);
        lastProgress = value;
      }
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const measure = () => {
      headerHeight = header.getBoundingClientRect().height;
      cutoff = Math.max(0, action.offsetTop - 24);
      // Measure both ends of the fold independently of the current scroll position.
      stack.style.setProperty('--invitation-stack-progress', '0');
      lastProgress = '';
      const expanded = stack.offsetHeight;
      const top = headerHeight - cutoff;
      const customTop = top + intro.offsetHeight;
      const textSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
      enabled = expanded + top + 200 <= window.innerHeight
        && boundary.clientWidth >= 48 * textSize && textSize <= 23;
      stack.dataset.stackEnabled = String(enabled);
      if (enabled) {
        boundary.style.setProperty('--invitation-stack-top', `${top}px`);
        boundary.style.setProperty('--invitation-custom-top', `${customTop}px`);
        stack.style.setProperty('--invitation-stack-progress', '1');
        // Sticky uses the layout box, while the fold scales the artwork from the top.
        const gap = stack.getBoundingClientRect().bottom - custom.getBoundingClientRect().bottom;
        boundary.style.setProperty('--invitation-scale-gap', `${gap}px`);
        footer.style.setProperty('--invitation-rest', `${headerHeight + custom.offsetHeight + 20}px`);
      } else {
        clearMeasurements();
      }
      window.cancelAnimationFrame(frame);
      update();
    };

    const revealFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!enabled || !(target instanceof HTMLElement) || !target.matches(':focus-visible')) return;
      if (target.getBoundingClientRect().top < headerHeight + 6) {
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    };

    const observer = new ResizeObserver(measure);
    // The custom section changes height as it folds; observing it would feed
    // every animation frame back into the expanded-layout measurement.
    [intro, header].forEach(element => observer.observe(element));
    boundary.addEventListener('focusin', revealFocus);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    measure();
    void document.fonts.ready.then(() => { if (!disposed) measure(); });

    return () => {
      disposed = true;
      observer.disconnect();
      boundary.removeEventListener('focusin', revealFocus);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', scheduleUpdate);
      window.cancelAnimationFrame(frame);
      header.removeAttribute('data-invitation-pinned');
      // The footer survives route changes. Keep the invitation's own layout
      // intact during effect replays so the browser cannot clamp a restored scroll.
      footer.style.removeProperty('--invitation-rest');
    };
  }, [boundaryRef, desktopMotion]);
}
