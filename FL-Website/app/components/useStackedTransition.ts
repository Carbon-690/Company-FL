import { useEffect, type RefObject } from 'react';

/** The final story scene recedes as reviews cover it. */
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
            if (root.dataset.stackComplete !== complete) root.dataset.stackComplete = complete;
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
          };
          ScrollTrigger.refresh();
        };
        updateMotion();
      }, () => { /* The story can continue directly into reviews. */ });
    };
    const observer = new MutationObserver(updateMotion);
    observer.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    // The preceding story changes height on rotation. Keep readers in the
    // reviews if they were reading them, without redirecting other visitors.
    let reading = false;
    let frame = 0;
    const paper = new IntersectionObserver(([entry]) => {
      root.toggleAttribute('data-reviews-visible', entry.isIntersecting);
      reading = entry.intersectionRect.height > (entry.rootBounds?.height ?? innerHeight) / 3;
    }, { rootMargin: '-64px 0px 0px', threshold: [0, .1, .25, .5, .75] });
    paper.observe(reviews);
    const orientation = window.matchMedia('(orientation: portrait)');
    const rotate = () => {
      if (!reading) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        reviews.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    };
    orientation.addEventListener('change', rotate);
    updateMotion();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      orientation.removeEventListener('change', rotate);
      paper.disconnect();
      delete root.dataset.reviewsVisible;
      observer.disconnect();
      cleanupAnimation?.();
    };
  }, [experience]);
}
