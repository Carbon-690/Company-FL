import { useEffect, type RefObject } from 'react';

/** CSS handles pinning and footer release; scroll progress drives the custom section's fold. */
export function useInvitationStack(boundaryRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const boundary = boundaryRef.current;
    const stack = boundary?.querySelector<HTMLElement>('[data-invitation-stack]');
    const intro = boundary?.querySelector<HTMLElement>('[data-invitation-intro]');
    const action = boundary?.querySelector<HTMLElement>('[data-invitation-action]');
    const custom = boundary?.querySelector<HTMLElement>('[data-custom-invitation]');
    const customCopy = custom?.querySelector<HTMLElement>('[data-custom-copy]');
    const header = document.querySelector<HTMLElement>('header[role="banner"]');
    if (!boundary || !stack || !intro || !action || !custom || !customCopy || !header) return;

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let cutoff = 0;
    let headerHeight = 0;
    let enabled = false;
    let disposed = false;
    let lastProgress = '';
    const smooth = (value: number) => {
      const fraction = Math.max(0, Math.min(1, value));
      return fraction * fraction * (3 - 2 * fraction);
    };

    const update = () => {
      frame = 0;
      // Start compressing only once the CTA strip has reached the header.
      const progress = enabled ? smooth(-(boundary.getBoundingClientRect().top + cutoff - headerHeight) / 220) : 0;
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
      boundary.style.setProperty('--invitation-intro-height', `${intro.offsetHeight}px`);
      // Layout offsets stay stable while the CTA's entrance animation moves it.
      cutoff = Math.max(0, action.offsetTop - 24);
      // Measure the expanded layout, independently of its current scroll fold.
      stack.style.setProperty('--invitation-stack-progress', '0');
      lastProgress = '';
      stack.style.setProperty('--custom-copy-height', `${customCopy.scrollHeight}px`);
      const visibleHeight = stack.offsetHeight - cutoff;
      // Keep enough room below the stack to read and interact with the FAQ.
      enabled = !preference.matches && visibleHeight + headerHeight + 120 <= window.innerHeight;
      stack.dataset.stackEnabled = String(enabled);
      stack.style.setProperty('--invitation-stack-top', `${headerHeight - cutoff}px`);
      window.cancelAnimationFrame(frame);
      update();
    };

    const observer = new ResizeObserver(measure);
    // The custom section changes height as it folds; observing it would feed
    // every animation frame back into the expanded-layout measurement.
    [intro, header].forEach(element => observer.observe(element));
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    preference.addEventListener('change', measure);
    measure();
    void document.fonts.ready.then(() => { if (!disposed) measure(); });

    return () => {
      disposed = true;
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', scheduleUpdate);
      preference.removeEventListener('change', measure);
      window.cancelAnimationFrame(frame);
      delete stack.dataset.stackEnabled;
      stack.style.removeProperty('--invitation-stack-top');
      stack.style.removeProperty('--invitation-stack-progress');
      stack.style.removeProperty('--custom-copy-height');
      boundary.style.removeProperty('--invitation-intro-height');
    };
  }, [boundaryRef]);
}
