import { useCallback, useEffect, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router';

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => { const p = clamp(value); return p * p * (3 - 2 * p); };
// Client effects populate this set; server rendering never records visitors.
const visitedHomeEntries = new Set<string>();

/** Effect 01 from the approved scroll study. All per-frame state stays outside React. */
export function useCinematicScroll(experience: RefObject<HTMLDivElement | null>) {
  const { key: entryKey } = useLocation();
  const navigationType = useNavigationType();
  const goToChapter = useCallback((index: number) => {
    const root = experience.current;
    const track = root?.querySelector<HTMLElement>('[data-story-track]');
    if (!root || !track) return;
    const start = track.querySelector<HTMLElement>('[data-story-start]')!;
    const top = start.getBoundingClientRect().top + window.scrollY;
    const animated = root.dataset.motion === 'cinematic';
    const chapterHeight = parseFloat(root.style.getPropertyValue('--cinematic-snap-viewport')) || window.innerHeight;
    const scene = track.querySelectorAll<HTMLElement>('[data-story-scene]')[index];
    window.scrollTo({
      top: animated ? top + index * chapterHeight : (scene?.getBoundingClientRect().top ?? 0) + window.scrollY,
      behavior: animated ? 'smooth' : 'instant',
    });
  }, [experience]);

  useEffect(() => {
    const root = experience.current;
    if (!root) return;
    const intro = root.querySelector<HTMLElement>('[data-intro-track]')!;
    const hero = root.querySelector<HTMLElement>('[data-hero-layer]')!;
    const art = root.querySelector<HTMLElement>('[data-hero-art]')!;
    const copy = root.querySelector<HTMLElement>('[data-hero-copy]')!;
    const features = root.querySelector<HTMLElement>('[data-hero-features]')!;
    const heroFooter = features.nextElementSibling as HTMLElement | null;
    const track = root.querySelector<HTMLElement>('[data-story-track]')!;
    const start = track.querySelector<HTMLElement>('[data-story-start]')!;
    const scenes = [...track.querySelectorAll<HTMLElement>('[data-story-scene]')];
    const firstSceneArt = scenes[0].querySelector<HTMLElement>('[data-scene-art]')!;
    const images = scenes.map(scene => scene.querySelector<HTMLImageElement>('img')!);
    const controls = [...root.querySelectorAll<HTMLElement>('[data-chapter-control]')];
    const progress = root.querySelector<HTMLElement>('[data-chapter-progress]')!;
    const mobileNavigation = root.querySelector<HTMLElement>('[data-mobile-chapter-nav]')!;
    const chapterRange = root.querySelector<HTMLInputElement>('[data-chapter-range]')!;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = window.matchMedia('(max-width: 767px) and (pointer: coarse)');
    const touch = window.matchMedia('(hover: none), (pointer: coarse)');
    const continuation = document.querySelector<HTMLElement>('[data-reviews]');
    const pageFooter = document.querySelector('footer');
    let frame = 0, active = -1, disposed = false;
    let viewport = window.innerHeight, heroHeight = viewport, introTop = 0, storyTop = 0;
    let viewportWidth = window.innerWidth;
    let normalScrollStart = Infinity;
    let reviewsTop = Infinity, reviewBrake = false;
    let lastHeroProgress = NaN, lastStoryProgress = NaN;

    function updateSnapScope() {
      // Keep the native reviews stop through the entire mobile fling. Removing
      // it as soon as the story exits lets compositor momentum skip reviews.
      const enabled = String(window.scrollY < normalScrollStart - 1
        || (mobile.matches && reviewBrake));
      if (root!.dataset.snapEnabled !== enabled) root!.dataset.snapEnabled = enabled;
    }

    function releaseReviews() {
      if (window.scrollY < reviewsTop - 2) return;
      reviewBrake = false;
      delete root!.dataset.reviewBrake;
      updateSnapScope();
    }

    function onTouchStart(event: TouchEvent) {
      releaseReviews();
      if (!mobile.matches || !continuation || root!.dataset.motion !== 'cinematic'
        || event.touches.length !== 1 || window.scrollY < storyTop - 2 || window.scrollY >= reviewsTop - 2
        || (event.target as Element).closest('a, button, input, [role="dialog"]')) return;
      // Arm only for a finger gesture in the story, so programmatic navigation
      // and restored positions retain the original oversized final scroll area.
      reviewBrake = true;
      root!.dataset.reviewBrake = 'true';
      updateSnapScope();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (mobile.matches && event.key === 'End'
        && !(event.target as Element).closest('input, textarea, select, [contenteditable="true"]')) {
        reviewBrake = false;
        delete root!.dataset.reviewBrake;
        root!.dataset.snapEnabled = 'false';
      }
    }

    function clearAnimation() {
      lastHeroProgress = lastStoryProgress = NaN;
      [hero, art, copy, features, firstSceneArt, progress, ...scenes, ...images].forEach(element => element.removeAttribute('style'));
      hero.inert = false;
      hero.removeAttribute('aria-hidden');
      copy.inert = false;
      copy.removeAttribute('aria-hidden');
      mobileNavigation.style.removeProperty('--chapter-progress');
      scenes.forEach(scene => {
        scene.removeAttribute('aria-hidden');
        scene.removeAttribute('data-active');
        scene.inert = false;
      });
      active = -1;
    }

    function setActive(index: number) {
      if (active === index) return;
      active = index;
      scenes.forEach((scene, i) => {
        scene.dataset.active = String(i === index);
        scene.setAttribute('aria-hidden', String(i !== index));
        scene.inert = i !== index;
      });
      controls.forEach((control, i) => control.setAttribute('aria-current', String(i === index)));
      chapterRange.value = String(index + 1);
      chapterRange.setAttribute('aria-valuetext', `Step ${index + 1} of ${scenes.length}: ${controls[index].dataset.chapterLabel}`);
    }

    function draw() {
      frame = 0;
      if (disposed || root!.dataset.motion !== 'cinematic') return;
      const position = window.scrollY;
      const p = clamp((position - introTop - Math.max(0, heroHeight - viewport)) / (viewport * .95));
      // Completed phases keep their final DOM state as later sections scroll.
      if (p !== lastHeroProgress) {
        lastHeroProgress = p;
        art.style.transform = `scale(${1 + p * .14}) translateY(${-p * 28}px)`;
        copy.style.transform = `translateY(${-p * 95}px)`;
        copy.style.opacity = String(1 - smooth((p - .1) / .75));
        copy.inert = p >= .85;
        if (copy.inert) copy.setAttribute('aria-hidden', 'true');
        else copy.removeAttribute('aria-hidden');
        features.style.opacity = String(1 - smooth(p * 2));
        hero.style.opacity = String(1 - smooth((p - .22) / .78));
        firstSceneArt.style.transform = `scale(${1.08 - smooth(p) * .08})`;
        // A faded hero must not leave invisible links in keyboard navigation.
        hero.inert = p >= .98;
        hero.style.pointerEvents = hero.inert ? 'none' : 'auto';
        if (hero.inert) hero.setAttribute('aria-hidden', 'true');
        else hero.removeAttribute('aria-hidden');
      }

      const storyProgress = clamp((position - storyTop) / (viewport * 5));
      if (storyProgress === lastStoryProgress) return;
      lastStoryProgress = storyProgress;
      const timeline = Math.min(4.999, storyProgress * 5);
      mobileNavigation.style.setProperty('--chapter-progress', String(clamp(timeline / (scenes.length - 1))));
      const index = Math.min(4, Math.floor(timeline));
      const fraction = timeline - index;
      const transition = index === 4 ? 0 : smooth((fraction - .55) / .45);
      scenes.forEach((scene, i) => {
        const current = i === index, next = i === index + 1;
        scene.style.opacity = String(current ? 1 - transition : next ? transition : 0);
        scene.style.transform = `translateY(${next ? (1 - transition) * 30 : current ? -transition * 20 : 0}px)`;
        images[i].style.transform = `scale(${current ? 1 + fraction * .055 : 1})`;
      });
      setActive(transition > .5 && index < 4 ? index + 1 : index);
      progress.style.transform = `scaleX(${storyProgress})`;
    }

    function schedule() {
      updateSnapScope();
      if (!frame && !disposed) frame = window.requestAnimationFrame(draw);
    }

    function measure() {
      if (disposed) return;
      lastHeroProgress = lastStoryProgress = NaN;
      // Mobile browser chrome changes innerHeight during a swipe. Resizing the
      // five-chapter track then shifts every section below it by hundreds of
      // pixels. Keep its height until the device width changes (e.g. rotation).
      if (!touch.matches || viewportWidth !== window.innerWidth) viewport = window.innerHeight;
      viewportWidth = window.innerWidth;
      // Larger mobile copy and actions can outgrow the artwork's aspect ratio.
      // Keep the complete footer inside the pinned surface before dissolving it.
      const mobileContentHeight = window.innerWidth <= 600 ? Math.max(
        features.offsetTop + features.offsetHeight,
        (heroFooter?.offsetTop ?? 0) + (heroFooter?.offsetHeight ?? 0),
      ) + 8 : 0;
      heroHeight = window.innerWidth <= 600 ? Math.max(viewport, window.innerWidth * 1.79, mobileContentHeight) : viewport;
      root!.style.setProperty('--cinematic-hero-height', `${heroHeight}px`);
      root!.style.setProperty('--cinematic-intro-extra', `${viewport * .95}px`);
      root!.style.setProperty('--cinematic-stage-top', `${Math.min(0, viewport - heroHeight)}px`);
      root!.style.setProperty('--cinematic-story-travel', `${viewport * 5}px`);
      const textEnlarged = parseFloat(getComputedStyle(document.documentElement).fontSize) > 23;
      const enabled = !preference.matches && !textEnlarged;
      root!.dataset.cinematicReady = 'true';
      if (!enabled) {
        root!.dataset.motion = 'static';
        delete root!.dataset.snapReady;
        clearAnimation();
        return;
      }
      root!.dataset.motion = 'cinematic';
      // The native chapter flow is preferable to clipping copy on a short viewport.
      const heroSurface = copy.offsetParent as HTMLElement | null;
      // Compare layout dimensions throughout. Client rects include zoom/transforms
      // and retain fractions that clientWidth rounds, causing false overflow.
      const heroDoesNotFit = copy.offsetTop + copy.offsetHeight > (heroSurface?.clientHeight ?? hero.offsetHeight)
        || features.offsetTop < copy.offsetTop + copy.offsetHeight - parseFloat(getComputedStyle(copy).paddingBottom)
        || copy.offsetWidth > hero.clientWidth + 1 || features.offsetWidth > hero.clientWidth + 1;
      const sceneDoesNotFit = scenes.some(scene => {
        const content = scene.querySelector<HTMLElement>('[data-scene-copy]')!;
        return content.scrollHeight > viewport - 85 || content.scrollWidth > content.clientWidth + 1;
      });
      if (sceneDoesNotFit || heroDoesNotFit) {
        root!.dataset.motion = 'static';
        delete root!.dataset.snapReady;
        clearAnimation();
        return;
      }
      introTop = intro.getBoundingClientRect().top + window.scrollY;
      storyTop = start.getBoundingClientRect().top + window.scrollY;
      root!.style.setProperty('--cinematic-snap-start', `${storyTop - introTop}px`);
      root!.style.setProperty('--cinematic-snap-viewport', `${viewport}px`);
      const continuationTop = (continuation?.getBoundingClientRect().top ?? root!.getBoundingClientRect().bottom) + window.scrollY;
      reviewsTop = continuationTop;
      // Release the page as the final chapter leaves its pinned reading stage.
      normalScrollStart = Math.min(continuationTop, storyTop + scenes.length * viewport);
      const pageEnd = pageFooter ? pageFooter.getBoundingClientRect().bottom + window.scrollY : continuationTop + viewport;
      // One oversized final area lets the last chapter exit at native speed.
      // It reaches the page bottom so no later section becomes a snap target.
      root!.style.setProperty('--cinematic-snap-tail', `${Math.max(viewport, pageEnd - (storyTop + (scenes.length - 1) * viewport))}px`);
      updateSnapScope();
      root!.dataset.snapReady = 'true';
      active = -1;
      draw();
    }

    function alignHash() {
      if (!location.hash || root!.dataset.motion !== 'cinematic') return;
      if (location.hash === '#discover') {
        window.scrollTo({ top: storyTop, behavior: 'instant' });
        draw();
        return;
      }
      // A later section may overlap the story's snap area during the stacked
      // handoff. Release snapping before honoring a direct section link.
      const target = document.getElementById(location.hash.slice(1));
      if (!target) return;
      const top = target.getBoundingClientRect().top + window.scrollY;
      if (top < normalScrollStart) return;
      reviewBrake = false;
      delete root!.dataset.reviewBrake;
      root!.dataset.snapEnabled = 'false';
      window.scrollTo({ top, behavior: 'instant' });
      schedule();
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('scrollend', releaseReviews);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', measure);
    window.addEventListener('hashchange', alignHash);
    preference.addEventListener('change', measure);
    const observer = new ResizeObserver(measure);
    observer.observe(copy);
    if (continuation) observer.observe(continuation);
    if (pageFooter) observer.observe(pageFooter);
    scenes.forEach(scene => observer.observe(scene.querySelector('[data-scene-copy]')!));
    measure();
    // Layout is established before aligning a direct link into the pinned story.
    const browserNavigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const restoring = navigationType === 'POP' && (visitedHomeEntries.has(entryKey)
      || browserNavigation?.type === 'reload' || browserNavigation?.type === 'back_forward');
    const initialAlignment = window.requestAnimationFrame(() => {
      visitedHomeEntries.add(entryKey);
      if (restoring) schedule();
      else alignHash();
    });
    void document.fonts.ready.then(() => { if (!disposed) measure(); });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(initialAlignment);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('scrollend', releaseReviews);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', measure);
      window.removeEventListener('hashchange', alignHash);
      preference.removeEventListener('change', measure);
      delete root.dataset.reviewBrake;
    };
  }, [experience, entryKey, navigationType]);

  return goToChapter;
}
