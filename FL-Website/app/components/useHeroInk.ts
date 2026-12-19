import { useEffect, type RefObject } from 'react';
import { desktopMotionQuery } from './desktop-motion';
import styles from './Hero.module.css';

// Convert points on the tilted underline and the heart to the overlay's coordinates.
function inkRoute(hero: HTMLElement, layer: SVGSVGElement, underline: SVGSVGElement, heart: SVGSVGElement) {
  const overlay = layer.getScreenCTM();
  const word = underline.getScreenCTM();
  const seal = heart.getScreenCTM();
  if (!overlay || !word || !seal) return null;
  const toLayer = overlay.inverse();
  const stacked = getComputedStyle(hero).flexDirection === 'column';
  const start = new DOMPoint(stacked ? 258 : 264, 13).matrixTransform(word).matrixTransform(toLayer);
  const end = new DOMPoint(38, 45).matrixTransform(seal).matrixTransform(toLayer);
  const from = `M${start.x} ${start.y}`;
  const to = `${end.x} ${end.y}`;

  if (stacked) {
    // Follow the outer margin past the copy, then turn above the couple's heads.
    const edge = layer.clientWidth - Math.max(9, (layer.clientWidth - 375) * .18);
    const buttons = hero.querySelector(`.${styles.buttons}`)!.getBoundingClientRect();
    const art = hero.querySelector('[data-hero-art]')!.getBoundingClientRect();
    const bend = new DOMPoint(0, buttons.top).matrixTransform(toLayer).y - 10;
    const bottom = new DOMPoint(0, buttons.bottom).matrixTransform(toLayer).y;
    const top = new DOMPoint(0, art.top).matrixTransform(toLayer).y;
    if (start.x >= edge || end.y > window.innerHeight) return null;
    return {
      tail: 18,
      path: `${from} C${edge + 4} ${start.y - 4} ${edge + 6} ${bend - 28} ${edge - 10} ${bend}
        c-9 15 -16 -5 -3 -3
        C${edge + 8} ${bend + 1} ${edge + 8} ${bottom + 10} ${edge - 41} ${bottom + 18}
        C${edge - 82} ${bottom + 25} ${end.x + 14} ${top - 22} ${to}`,
    };
  }

  // Fit a single pen loop into the space between the text and the drawing.
  const title = document.createRange();
  title.selectNodeContents(hero.querySelector(`.${styles.title} > span`)!);
  const right = new DOMPoint(title.getBoundingClientRect().right, 0).matrixTransform(toLayer).x;
  const gap = end.x - right;
  const rise = start.y - end.y;
  if (rise < 48 || gap < 70) return null;
  const x = right + gap * .36;
  const y = start.y - rise * .4;
  const r = Math.min(31, gap * .115, rise * .095);
  return {
    tail: 44,
    path: `${from} C${(start.x + x) / 2} ${start.y - 5} ${x + r * .8} ${start.y + 13} ${x} ${y}
      c${-r * .52} ${-r * 2.5} ${-r * 2} ${-r * .42} ${-r * .4} ${-r * .13}
      C${x + r * 2.6} ${y + r * .26} ${end.x - 103} ${end.y - 85} ${to}`,
  };
}

export function useHeroInk(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const hero = ref.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    const { signal } = controller;
    const effects: Animation[] = [];
    let frame = 0;
    function finish() {
      controller.abort();
      cancelAnimationFrame(frame);
      effects.forEach(effect => effect.cancel());
      hero.dataset.inkReady = 'true';
    }

    function draw() {
      if (signal.aborted || document.hidden || effects.length) return;
      if (window.scrollY > 0 || reduced.matches || !hero.animate) {
        finish();
        return;
      }
      const underline = hero.querySelector<SVGSVGElement>(`.${styles.title} svg`)!;
      const heart = hero.querySelector<SVGSVGElement>(`.${styles.heart}`)!;
      const layer = hero.querySelector<SVGSVGElement>(`.${styles.thread}`)!;
      const route = inkRoute(hero, layer, underline, heart);
      const mobile = !window.matchMedia(desktopMotionQuery).matches;
      const start = 650;
      const travel = mobile ? 1150 : 840;
      const arrival = start + (route ? travel : 0);
      function animate(element: Element, frames: Keyframe[], duration: number, delay: number, easing = 'ease-out') {
        const effect = element.animate(frames, { duration, delay, easing, fill: 'both' });
        effects.push(effect);
        return effect;
      }

      animate(underline, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 470, 180, 'ease-in-out');
      if (route) {
        // On phones keep the entire stroke until it joins the heart. The shorter
        // desktop trail continues past the end of the curve to clear itself.
        const tail = mobile ? 100 : route.tail;
        const distance = mobile ? 100 : 100 + tail;
        const lines = layer.querySelectorAll('path');
        lines.forEach((line, index) => {
          const dash = index === 0 ? tail : .01;
          line.setAttribute('d', route.path);
          const strokeDasharray = `${dash} 200`;
          animate(line, [
            { strokeDasharray, strokeDashoffset: dash },
            { strokeDasharray, strokeDashoffset: dash - distance },
          ], travel * distance / 100, start, 'linear');
        });
        if (mobile) {
          animate(layer, [
            { opacity: 0 }, { opacity: 1, offset: .04 },
            { opacity: 1, offset: .79 }, { opacity: 0 },
          ], travel + 550, start, 'linear');
        }
        // A phone's browser bars can resize the viewport during startup.
        // Reroute the stroke without restarting its animation clock.
        window.addEventListener('resize', () => {
          const next = inkRoute(hero, layer, underline, heart);
          if (!next) return finish();
          lines.forEach(line => line.setAttribute('d', next.path));
        }, { signal });
      }
      heart.querySelectorAll('path').forEach((line, index) => {
        animate(line, [
          { strokeDasharray: '1 1', strokeDashoffset: 1 },
          { strokeDasharray: '1 1', strokeDashoffset: 0 },
        ], index ? 180 : 395, arrival - 60 + index * 280, 'ease-in-out');
      });
      animate(heart, [
        { transform: 'scale(1)' }, { transform: 'scale(1.23) rotate(-6deg)', offset: .37 },
        { transform: 'scale(.97)', offset: .76 }, { transform: 'scale(1)' },
      ], 450, arrival + 325).onfinish = finish;
      animate(hero.querySelector(`.${styles.hint}`)!, [
        { opacity: 0, translate: '5px 2px' }, { opacity: 1, translate: '0 0' },
      ], 265, arrival + 444);
      hero.dataset.inkReady = 'true';
    }

    function onVisibilityChange() {
      if (document.hidden) {
        effects.forEach(effect => { if (effect.playState === 'running') effect.pause(); });
      } else if (effects.length) {
        effects.forEach(effect => { if (effect.playState === 'paused') effect.play(); });
      } else {
        // Measure only after the visible page has requested the heading fonts.
        frame = requestAnimationFrame(() => { void document.fonts.ready.then(draw); });
      }
    }

    // Snap initialization can dispatch a scroll event without leaving the top.
    window.addEventListener('scroll', () => {
      if (window.scrollY > 0) finish();
    }, { passive: true, signal });
    hero.addEventListener('focusin', finish, { signal });
    hero.addEventListener('pointerdown', event => {
      if (event.target instanceof Element && event.target.closest('a, summary, button')) finish();
    }, { signal });
    document.addEventListener('visibilitychange', onVisibilityChange, { signal });
    reduced.addEventListener('change', finish, { signal });
    onVisibilityChange();
    return () => {
      finish();
      delete hero.dataset.inkReady;
    };
  }, [ref]);
}
