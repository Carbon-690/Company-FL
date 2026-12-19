import { useLayoutEffect, useRef, type RefObject } from 'react';

const pixelsPerSecond = 30;
const hoverRate = .22;

export function useReviewMarquee(
  rowRef: RefObject<HTMLDivElement | null>,
  rowIndex: 0 | 1,
  phases: [number, number],
  paused: boolean,
) {
  const refreshPlayback = useRef<() => void>(null);

  useLayoutEffect(() => {
    if (!rowRef.current) return;
    const row = rowRef.current;
    const cards = Array.from(row.querySelectorAll<HTMLElement>('[data-review-card]'));
    const direction = rowIndex === 0 ? -1 : 1;
    let animations: Animation[] = [];
    let duration = 0;
    let lastWidth = 0;
    let lastSlots = 0;
    let visible = false;

    function playback() {
      const rate = row.matches(':hover') ? hoverRate : 1;
      const stopped = !visible || row.hasAttribute('data-review-paused')
        || row.querySelector(':focus-visible, [aria-expanded=true]:focus');
      animations.forEach(animation => {
        if (animation.playbackRate !== rate) animation.updatePlaybackRate(rate);
        if (stopped && animation.playState !== 'paused') animation.pause();
        if (!stopped && animation.playState !== 'running') animation.play();
      });
    }

    function savePhase() {
      if (duration) phases[rowIndex] = (Number(animations[0].currentTime) % duration) / duration;
    }

    function measure() {
      const width = cards[0].getBoundingClientRect().width;
      if (!width) return;
      // Leave a whole card outside the viewport at the point where it wraps.
      const slots = Math.max(cards.length, Math.ceil(row.clientWidth / width - .001) + 1);
      if (width === lastWidth && slots === lastSlots) return;
      lastWidth = width;
      lastSlots = slots;
      savePhase();
      animations.forEach(animation => animation.cancel());
      const distance = width * slots;
      duration = distance / pixelsPerSecond * 1000;
      animations = cards.map((card, index) => {
        const from = direction < 0 ? slots - 1 : -1;
        const phase = direction < 0 ? from - index : index + 1;
        const start = (from - index) * width;
        const animation = card.animate([
          { transform: `translateX(${start}px)` },
          { transform: `translateX(${start + direction * distance}px)` },
        ], { duration, iterations: Infinity, iterationStart: phase / slots });
        animation.currentTime = phases[rowIndex] * duration;
        return animation;
      });
      playback();
    }

    function revealFocus(event: FocusEvent) {
      const target = event.target as HTMLElement;
      const card = target.closest<HTMLElement>('[data-review-card]');
      if (card && duration && target.matches(':focus-visible')) {
        const strip = row.getBoundingClientRect();
        const note = card.getBoundingClientRect();
        if (note.left < strip.left + 12 || note.right > strip.right - 12) {
          // Bring a clipped keyboard target into view while keeping the row in order.
          const delta = (strip.left + strip.right - note.left - note.right) / 2;
          const time = Number(animations[0].currentTime) + delta / (direction * pixelsPerSecond) * 1000;
          const wrapped = ((time % duration) + duration) % duration;
          animations.forEach(animation => { animation.currentTime = wrapped; });
        }
      }
      playback();
    }

    const resize = new ResizeObserver(measure);
    resize.observe(row);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio > 0;
      playback();
    });
    intersection.observe(row);
    const leaveFocus = () => queueMicrotask(playback);
    row.addEventListener('pointerenter', playback);
    row.addEventListener('pointerleave', playback);
    row.addEventListener('focusin', revealFocus);
    row.addEventListener('focusout', leaveFocus);
    refreshPlayback.current = playback;
    measure();
    return () => {
      savePhase();
      animations.forEach(animation => animation.cancel());
      animations = [];
      resize.disconnect();
      intersection.disconnect();
      row.removeEventListener('pointerenter', playback);
      row.removeEventListener('pointerleave', playback);
      row.removeEventListener('focusin', revealFocus);
      row.removeEventListener('focusout', leaveFocus);
      refreshPlayback.current = null;
    };
  }, [phases, rowIndex, rowRef]);

  useLayoutEffect(() => { refreshPlayback.current?.(); }, [paused]);
}
