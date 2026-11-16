import { useEffect, type RefObject } from 'react';

/** Experimental handoff: the final story scene recedes as reviews cover it. */
export function useStackedTransition(experience: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = experience.current;
    const stage = root?.querySelector<HTMLElement>('[data-story-stage]');
    const reviews = document.querySelector<HTMLElement>('[data-reviews]');
    if (!root || !stage || !reviews) return;

    let disposed = false;
    let cleanupAnimation: (() => void) | undefined;

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);

      const updateMotion = () => {
        cleanupAnimation?.();
        cleanupAnimation = undefined;
        stage.inert = false;
        delete root.dataset.stackComplete;
        reviews.style.removeProperty('--review-aura-reveal');
        if (root.dataset.motion !== 'cinematic') return;

        const updateCoverage = (progress: number) => {
          const complete = progress >= 1;
          stage.inert = progress >= 0.98;
          // The opaque reviews backdrop masks the outgoing scene while its
          // synchronized mesh colors emerge continuously with the scroll.
          root.dataset.stackComplete = String(complete);
          const reveal = progress * progress * (3 - 2 * progress);
          reviews.style.setProperty('--review-aura-reveal', String(reveal));
        };

        const context = gsap.context(() => {
          gsap.fromTo(stage, { scale: 1, filter: 'blur(0px)', transformOrigin: '50% 50%' }, {
            scale: 0.75,
            filter: 'blur(12px)',
            ease: 'none',
            scrollTrigger: {
              trigger: reviews,
              start: 'top bottom',
              end: 'top top',
              scrub: true,
              invalidateOnRefresh: true,
              onUpdate: self => updateCoverage(self.progress),
              onRefresh: self => updateCoverage(self.progress),
            },
          });
        }, root);
        cleanupAnimation = () => {
          context.revert();
          stage.inert = false;
          delete root.dataset.stackComplete;
          reviews.style.removeProperty('--review-aura-reveal');
        };
        ScrollTrigger.refresh();
      };

      const observer = new MutationObserver(updateMotion);
      observer.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
      updateMotion();
      if (disposed) observer.disconnect();
      else disconnect = () => observer.disconnect();
    });

    let disconnect: (() => void) | undefined;
    return () => {
      disposed = true;
      disconnect?.();
      cleanupAnimation?.();
    };
  }, [experience]);
}
