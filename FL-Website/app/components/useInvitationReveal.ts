import { useEffect, type RefObject } from 'react';

export function useInvitationReveal(invitationRef: RefObject<HTMLElement | null>, desktopMotion: boolean) {
  useEffect(() => {
    const invitation = invitationRef.current;
    if (!desktopMotion || !invitation || !('IntersectionObserver' in window)) return;

    const reveals = Array.from(invitation.querySelectorAll<HTMLElement>('[data-invitation-reveal]'));
    // Prepare the whole sequence before its container comes into view.
    const animations = reveals.map((target, index) => {
      const isAction = target instanceof HTMLAnchorElement;
      const animation = target.animate(
        [
          { opacity: 0, filter: `blur(${isAction ? 2 : 6}px)`, transform: `translateY(${isAction ? 4 : 8}px)` },
          { opacity: 1, filter: 'blur(0)', transform: 'translateY(0)' },
        ],
        { duration: index === 2 ? 2000 : 1600, delay: index * 180, easing: 'cubic-bezier(.25, .6, .3, 1)', fill: 'backwards' },
      );
      animation.pause();
      return animation;
    });

    let started = false;
    const observer = new IntersectionObserver(entries => {
      if (started || !entries.some(entry => entry.isIntersecting)) return;
      started = true;
      observer.disconnect();
      animations.forEach(animation => animation.play());
    }, { rootMargin: '0px 0px -24px 0px' });

    const revealFocused = () => {
      started = true;
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
    };
    invitation.addEventListener('focusin', revealFocused);
    observer.observe(invitation);

    return () => {
      observer.disconnect();
      invitation.removeEventListener('focusin', revealFocused);
      animations.forEach(animation => animation.cancel());
    };
  }, [invitationRef, desktopMotion]);
}
