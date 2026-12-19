import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { desktopMotionQuery } from './desktop-motion';
import { bindStoryGestures } from './story-gestures';

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => { const p = clamp(value); return p * p * (3 - 2 * p); };
function setInteractionHidden(element: HTMLElement, hidden: boolean) {
  if (element.inert === hidden) return;
  element.inert = hidden;
  if (hidden) element.setAttribute('aria-hidden', 'true');
  else element.removeAttribute('aria-hidden');
}
// Client effects populate this set; server rendering never records visitors.
const visitedHomeEntries = new Set<string>();

/** Effect 01 from the approved scroll study. Only scene changes update React state. */
export function useCinematicScroll(experience: RefObject<HTMLDivElement | null>) {
  const [index, setIndex] = useState(0);
  const jump = useRef<(next: number) => void>(() => {});
  const { key: entryKey, state } = useLocation();
  const navigationType = useNavigationType();
  const fromHero = navigationType !== 'POP' && state?.fromHero === true;

  // Establish the story's scroll height before the router restores a reader's
  // position in reviews or the store on Back.
  useLayoutEffect(() => {
    const root = experience.current;
    if (!root) return;
    const intro = root.querySelector<HTMLElement>('[data-intro-track]')!;
    const hero = root.querySelector<HTMLElement>('[data-hero-layer]')!;
    const art = root.querySelector<HTMLElement>('[data-hero-art]')!;
    const copy = root.querySelector<HTMLElement>('[data-hero-copy]')!;
    const track = root.querySelector<HTMLElement>('[data-story-track]')!;
    const start = track.querySelector<HTMLElement>('[data-story-start]')!;
    const scenes = [...track.querySelectorAll<HTMLElement>('[data-story-scene]')];
    const stage = track.querySelector<HTMLElement>('[data-story-stage]')!;
    const actions = track.querySelector<HTMLElement>('[data-story-actions]')!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktopMotion = window.matchMedia(desktopMotionQuery);
    const continuation = document.querySelector<HTMLElement>('[data-reviews]');
    const store = document.getElementById('store');
    const manualStore = !CSS.supports('(view-timeline: --store-arrival block) and (animation-timeline: --store-arrival) and (animation-range: 0% 100svh)');
    if (store) store.dataset.storeArrival = manualStore ? 'manual' : 'native';
    const pageFooter = document.querySelector('footer');
    let frame = 0, active = -1, disposed = false;
    let viewport = window.innerHeight, introTop = 0, storyTop = 0, stride = 0;
    let normalScrollStart = Infinity;
    let lastHeroProgress = NaN;
    let exitHeight = 0;
    let manualExit = false;
    let lastExitTime = -1;
    let reviewStart = 0, reviewTravel = 0, lastReviewTime = -1;
    let storeStart = 0, lastStoreTime = -1;
    let closingLink: { target: HTMLElement; input: AbortController } | undefined;

    function releaseClosingLink() {
      closingLink?.input.abort();
      closingLink = undefined;
    }

    function alignClosingLink() {
      if (!closingLink) return;
      root!.dataset.snapEnabled = 'false';
      closingLink.target.scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    function updateSnapScope() {
      const enabled = String(window.scrollY < normalScrollStart - 1);
      if (root!.dataset.snapEnabled !== enabled) root!.dataset.snapEnabled = enabled;
    }

    function clearAnimation() {
      lastHeroProgress = NaN;
      [hero, art, copy].forEach(element => element.removeAttribute('style'));
      [hero, copy, actions].forEach(element => setInteractionHidden(element, false));
    }

    function setActive(next: number) {
      if (next === active) return;
      active = next;
      setIndex(next);
    }

    function visit(next: number) {
      if (stride) window.scrollTo({ top: storyTop + next * stride, behavior: 'instant' });
      setActive(next);
    }
    jump.current = visit;

    function drawReviewArrival(progress: number) {
      if (!continuation) return;
      // Keep the last scene clear until the plane enters, then fade the
      // story into the paper as the review heading comes into view.
      const fade = smooth((progress - .1) / .66);
      const opacity = fade ? String(1 - fade) : '';
      if (stage.style.opacity !== opacity) stage.style.opacity = opacity;
      if (track.inert !== (fade >= .92)) track.inert = fade >= .92;
      // Release the layers as soon as the plane has left. The title and
      // postcard then render at rest, including on a direct link to #reviews.
      if (progress < 0 || progress >= .88) {
        if (lastReviewTime !== -1) {
          delete continuation.dataset.arriving;
          continuation.style.removeProperty('--arrival-delay');
          lastReviewTime = -1;
        }
        return;
      }
      // Native view timelines only need the entry/exit switch. Reuse the
      // hero's paused CSS animation fallback on browsers without timelines.
      const time = manualExit ? Math.round(1000 * progress) : 0;
      if (time === lastReviewTime) return;
      if (lastReviewTime === -1) continuation.dataset.arriving = manualExit ? 'manual' : 'native';
      if (manualExit) continuation.style.setProperty('--arrival-delay', `-${time}ms`);
      lastReviewTime = time;
    }

    function draw() {
      frame = 0;
      if (disposed) return;
      const position = window.scrollY;
      if (store && manualStore && !reduced.matches) {
        const time = Math.round(1000 * clamp((position - storeStart) / viewport));
        if (time !== lastStoreTime) {
          store.style.setProperty('--store-delay', `-${time}ms`);
          lastStoreTime = time;
        }
      }
      if (stride) {
        const chapter = Math.round((position - storyTop) / stride);
        setActive(Math.max(0, Math.min(chapter, scenes.length - 1)));
      }
      if (root!.dataset.motion !== 'cinematic') {
        if (exitHeight) {
          const time = Math.round(1000 * clamp(1 - (storyTop - position) / exitHeight));
          if (time !== lastExitTime) {
            // The last drawing finishes at 72%. Release the entrance styles
            // after that, even if the browser's view timeline stalled at zero.
            scenes[0].toggleAttribute('data-entering', time < 750);
            lastExitTime = time;
            if (manualExit) {
              intro.style.setProperty('--exit-delay', `-${time}ms`);
              scenes[0].style.setProperty('--exit-delay', `-${time}ms`);
            }
          }
          if (reviewTravel) drawReviewArrival((position - reviewStart) / reviewTravel);
        }
        return;
      }
      const p = clamp((position - introTop) / (viewport * .95));
      // Completed phases keep their final DOM state as later sections scroll.
      if (p !== lastHeroProgress) {
        lastHeroProgress = p;
        art.style.transform = `scale(${1 + p * .14}) translateY(${-p * 28}px)`;
        copy.style.transform = `translateY(${-p * 95}px)`;
        copy.style.opacity = String(1 - smooth((p - .1) / .75));
        setInteractionHidden(copy, p >= .85);
        hero.style.opacity = String(1 - smooth((p - .22) / .78));
        setInteractionHidden(actions, p < .98);
        // A faded hero must not leave invisible links in keyboard navigation.
        setInteractionHidden(hero, p >= .98);
        hero.style.pointerEvents = hero.inert ? 'none' : 'auto';
      }
    }

    function schedule() {
      if (root!.dataset.motion === 'cinematic') updateSnapScope();
      if (!frame && !disposed) frame = window.requestAnimationFrame(draw);
    }

    function syncScroll() {
      // A small viewport change can move every chapter above a deep link.
      // Keep the destination in place only until the reader starts interacting.
      alignClosingLink();
      // Older browsers sample the same store keyframes on the existing scroll frame.
      if (store && manualStore) storeStart = store.getBoundingClientRect().top + window.scrollY - viewport;
      if (stride || exitHeight || (manualStore && !reduced.matches)) window.addEventListener('scroll', schedule, { passive: true });
      else window.removeEventListener('scroll', schedule);
      draw();
    }

    function useStaticLayout() {
      // Resizing can move both the hero's lower edge and the chapter stops.
      // Follow a settled phone scene without interrupting a swipe between stops.
      const previousStop = storyTop + active * stride;
      const atStop = !desktopMotion.matches && stride > 0 && active >= 0
        && Math.abs(window.scrollY - previousStop) <= 1;
      if (root!.dataset.motion === 'cinematic') {
        clearAnimation();
        root!.dataset.motion = 'static';
      }
      delete root!.dataset.snapReady;
      delete root!.dataset.snapEnabled;
      const style = getComputedStyle(stage);
      const header = parseFloat(style.top) || 0;
      exitHeight = !desktopMotion.matches && !reduced.matches ? viewport - header : 0;
      manualExit = Boolean(style.getPropertyValue('--manual-exit'));
      // Test against the stage's stable 100svh minus the header. Using innerHeight
      // here can add or remove the entire pinned track when browser bars move.
      const room = parseFloat(style.minHeight) || viewport - header;
      track.dataset.scroll = String(!reduced.matches && stage.offsetHeight <= room + 1);
      storyTop = track.getBoundingClientRect().top + window.scrollY - header;
      stride = (track.offsetHeight - stage.offsetHeight) / (scenes.length - 1);
      if (atStop && stride && Math.abs(storyTop + active * stride - previousStop) > 1) visit(active);
      if (exitHeight && continuation) {
        reviewStart = continuation.getBoundingClientRect().top + window.scrollY - viewport;
        reviewTravel = Math.min(viewport, continuation.offsetHeight);
      }
      syncScroll();
    }

    function measure() {
      if (disposed) return;
      if (desktopMotion.matches || reduced.matches) drawReviewArrival(-1);
      viewport = window.innerHeight;
      root!.dataset.cinematicReady = 'true';
      if (!desktopMotion.matches || viewport < 570 || parseFloat(getComputedStyle(document.documentElement).fontSize) > 23) {
        useStaticLayout();
        return;
      }
      lastHeroProgress = NaN;
      root!.style.setProperty('--cinematic-hero-height', `${viewport}px`);
      root!.style.setProperty('--cinematic-intro-extra', `${viewport * .95}px`);
      root!.style.setProperty('--cinematic-story-travel', `${viewport * scenes.length}px`);
      if (root!.dataset.motion !== 'cinematic') root!.dataset.motion = 'cinematic';
      // The native chapter flow is preferable to clipping copy on a short viewport.
      // Compare layout dimensions throughout. Client rects include zoom/transforms
      // and retain fractions that clientWidth rounds, causing false overflow.
      const heroDoesNotFit = hero.scrollHeight > hero.clientHeight + 1
        || copy.offsetWidth + 2 * copy.offsetLeft > hero.clientWidth + 2;
      const sceneDoesNotFit = stage.offsetHeight > viewport + 1;
      if (sceneDoesNotFit || heroDoesNotFit) {
        useStaticLayout();
        return;
      }
      stride = viewport;
      introTop = intro.getBoundingClientRect().top + window.scrollY;
      storyTop = start.getBoundingClientRect().top + window.scrollY;
      root!.style.setProperty('--cinematic-snap-start', `${storyTop - introTop}px`);
      root!.style.setProperty('--cinematic-snap-viewport', `${viewport}px`);
      const continuationTop = (continuation?.getBoundingClientRect().top ?? root!.getBoundingClientRect().bottom) + window.scrollY;
      // Release the page as the final chapter leaves its pinned reading stage.
      normalScrollStart = Math.min(continuationTop, storyTop + scenes.length * viewport);
      const pageEnd = pageFooter ? pageFooter.getBoundingClientRect().bottom + window.scrollY : continuationTop + viewport;
      // One oversized final area lets the last chapter exit at native speed.
      // It reaches the page bottom so no later section becomes a snap target.
      root!.style.setProperty('--cinematic-snap-tail', `${Math.max(viewport, pageEnd - (storyTop + (scenes.length - 1) * viewport))}px`);
      updateSnapScope();
      root!.dataset.snapReady = 'true';
      syncScroll();
    }

    function alignHash(event?: HashChangeEvent) {
      // Back from a preview restores the exact ticket, even when the original URL was /#store.
      if (event?.oldURL.endsWith('#gift-preview')) return;
      releaseClosingLink();
      if (!location.hash) return;
      // Older links to gift selection now open the combined first scene.
      const chapter = location.hash === '#discover' || location.hash === '#chapter-discovery' ? 0
        : scenes.findIndex(scene => `#${scene.id}` === location.hash);
      if (chapter !== -1) {
        // The router already scrolls to #discover. Let the phone finish
        // that native, interruptible scroll when coming from the hero.
        if (chapter === 0 && fromHero && !desktopMotion.matches && !reduced.matches) {
          setActive(0);
          return;
        }
        if (!stride) window.scrollTo({ top: storyTop, behavior: 'instant' });
        visit(chapter);
        draw();
        return;
      }
      // Account for the story's measured height and the closing sections'
      // header margins, including on touch where the story gains scroll space.
      const target = document.getElementById(location.hash.slice(1));
      if (target?.closest('[data-invitation-boundary], #footer')) {
        const input = new AbortController();
        closingLink = { target, input };
        for (const event of ['wheel', 'pointerdown', 'keydown']) {
          window.addEventListener(event, releaseClosingLink, { passive: true, signal: input.signal });
        }
        alignClosingLink();
        schedule();
        return;
      }
      // The touch layout can gain a pinned reading distance after the browser
      // first resolves the fragment. Honor links below it after measurement.
      if (root!.dataset.motion !== 'cinematic') {
        if (location.hash === '#reviews' || location.hash === '#store') {
          target?.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
        return;
      }
      // A later section may overlap the story's snap area during the stacked
      // handoff. Release snapping before honoring a direct section link.
      if (!target) return;
      const top = target.getBoundingClientRect().top + window.scrollY;
      if (top < normalScrollStart) return;
      root!.dataset.snapEnabled = 'false';
      window.scrollTo({ top, behavior: 'instant' });
      schedule();
    }

    const observer = new ResizeObserver(measure);
    observer.observe(copy);
    if (continuation) observer.observe(continuation);
    if (pageFooter) observer.observe(pageFooter);
    scenes.forEach(scene => observer.observe(scene.querySelector('[data-scene-copy]')!));
    window.addEventListener('resize', measure);
    window.addEventListener('hashchange', alignHash);
    desktopMotion.addEventListener('change', measure);
    reduced.addEventListener('change', measure);
    measure();
    const releaseGestures = bindStoryGestures(root, () => ({ first: storyTop, stride, count: scenes.length }));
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
      releaseGestures();
      releaseClosingLink();
      if (store) {
        delete store.dataset.storeArrival;
        store.style.removeProperty('--store-delay');
      }
      drawReviewArrival(-1);
      window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(initialAlignment);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
      window.removeEventListener('hashchange', alignHash);
      desktopMotion.removeEventListener('change', measure);
      reduced.removeEventListener('change', measure);
    };
  }, [experience, entryKey, navigationType, fromHero]);

  return { fromHero, index, visit: (next: number) => jump.current(next) };
}
