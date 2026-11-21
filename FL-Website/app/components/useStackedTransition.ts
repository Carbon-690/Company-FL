import { useEffect, type RefObject } from 'react';

/** Experimental handoff: the final story scene recedes as reviews cover it. */
export function useStackedTransition(experience: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = experience.current;
    const stage = root?.querySelector<HTMLElement>('[data-story-stage]');
    const reviews = document.querySelector<HTMLElement>('[data-reviews]');
    if (!root || !stage || !reviews) return;

    let disposed = false;
    let requested = false;
    let startAnimation: (() => void) | undefined;
    let cleanupAnimation: (() => void) | undefined;

    const updateMotion = () => {
      if (root.dataset.motion !== 'cinematic') {
        cleanupAnimation?.();
        cleanupAnimation = undefined;
        return;
      }
      if (startAnimation) {
        if (!cleanupAnimation) startAnimation();
        return;
      }
      if (requested) return;
      requested = true;
      void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
        if (disposed) return;
        gsap.registerPlugin(ScrollTrigger);
        startAnimation = () => {

          const updateCoverage = (progress: number) => {
            const complete = String(progress >= 1);
            const inert = progress >= 0.98;
            if (stage.inert !== inert) stage.inert = inert;
            // The opaque reviews backdrop masks the outgoing scene while its
            // synchronized mesh colors emerge continuously with the scroll.
            if (root.dataset.stackComplete !== complete) root.dataset.stackComplete = complete;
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
        updateMotion();
      }, () => { /* The story can continue directly into reviews. */ });
    };
    const observer = new MutationObserver(updateMotion);
    observer.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    updateMotion();
    return () => {
      disposed = true;
      observer.disconnect();
      cleanupAnimation?.();
    };
  }, [experience]);
}
