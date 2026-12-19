import { useEffect, type RefObject } from 'react';

export function useInvitationReveal(boundaryRef: RefObject<HTMLElement | null>, desktopMotion: boolean) {
  useEffect(() => {
    if (!desktopMotion || !('IntersectionObserver' in window)) return;
    const intro = boundaryRef.current?.querySelector<HTMLElement>('[data-invitation-intro]');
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
