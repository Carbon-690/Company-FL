// A trackpad keeps sending wheel events while it coasts. Measure the gap from
// the last event so even a long tail belongs to the original gesture.
const wheelGap = 200;
const wheelThreshold = 24;
const swipeThreshold = 36;

type StoryLayout = { first: number; stride: number; count: number };

export function bindStoryGestures(root: HTMLElement, layout: () => StoryLayout) {
  function nextStop(from: number, direction: number) {
    const { first, stride, count } = layout();
    // No pinning for reduced motion or when the complete scene does not fit.
    if (!stride || from > first + (count - 1) * stride + 1) return;
    if (from < first - 1) return direction > 0 ? first : undefined;
    const next = Math.round((from - first) / stride) + direction;
    if (next < 0) return 0;
    return next < count ? first + next * stride : undefined;
  }

  function canPage(event: Event) {
    return !event.defaultPrevented && document.body.style.overflow !== 'hidden'
      && !(event.target instanceof Element && event.target.closest('dialog, [role="dialog"]'));
  }

  let lastWheel = -Infinity;
  let wheelDirection = 0;
  let wheelDistance = 0;
  function onWheel(event: WheelEvent) {
    if (!event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey
      || Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !canPage(event)) return;
    const direction = Math.sign(event.deltaY);
    if (event.timeStamp - lastWheel > wheelGap || direction !== wheelDirection) wheelDistance = 0;
    lastWheel = event.timeStamp;
    wheelDirection = direction;
    // Keep consuming momentum even after arriving at the last scene. A fresh
    // gesture at that position falls through to normal scrolling.
    if (wheelDistance >= wheelThreshold) {
      event.preventDefault();
      return;
    }
    const top = nextStop(window.scrollY, direction);
    if (top === undefined) return;
    event.preventDefault();
    wheelDistance += event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? Math.abs(event.deltaY) : wheelThreshold;
    if (wheelDistance >= wheelThreshold) window.scrollTo({ top, behavior: 'smooth' });
  }

  // On small screens a native page scroll can span almost two pinned scenes.
  function onKey(event: KeyboardEvent) {
    if (!['PageDown', 'PageUp', ' '].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey
      || !canPage(event) || !(event.target instanceof Element)) return;
    if (event.target !== document.body && !root.contains(event.target)) return;
    if (event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === ' ' && event.target.closest('button, summary, [role="button"]')) return;
    const up = event.key === 'PageUp' || (event.key === ' ' && event.shiftKey);
    const top = nextStop(window.scrollY, up ? -1 : 1);
    if (top === undefined) return;
    event.preventDefault();
    if (!event.repeat) window.scrollTo({ top, behavior: 'smooth' });
  }

  let swipe: { x: number; y: number; from: number; top?: number } | undefined;
  function onStart(event: TouchEvent) {
    swipe = undefined;
    if (event.touches.length !== 1 || !canPage(event) || (window.visualViewport?.scale ?? 1) > 1) return;
    const { clientX: x, clientY: y } = event.touches[0];
    swipe = { x, y, from: window.scrollY };
  }

  function onMove(event: TouchEvent) {
    if (!swipe || !event.cancelable || event.touches.length !== 1) return;
    const { clientX, clientY } = event.touches[0];
    const delta = swipe.y - clientY;
    if (swipe.top === undefined) {
      if (Math.abs(delta) > Math.abs(swipe.x - clientX)) {
        swipe.top = nextStop(swipe.from, Math.sign(delta));
      }
      if (swipe.top === undefined) {
        swipe = undefined;
        return;
      }
    }
    event.preventDefault();
    // Preserve the finger-driven hero transition, bounded by scene one. The
    // pinned scenes themselves animate when the swipe is released.
    const { first } = layout();
    if (root.dataset.motion === 'static' && (swipe.from < first - 1 || swipe.top === 0)) {
      window.scrollTo({ top: Math.max(0, Math.min(first, swipe.from + delta)), behavior: 'instant' });
    }
  }

  function onEnd(event: TouchEvent) {
    const gesture = swipe;
    swipe = undefined;
    if (gesture?.top === undefined || event.type === 'touchcancel' || !layout().stride) return;
    const { from, top } = gesture;
    const travel = (gesture.y - event.changedTouches[0].clientY) * Math.sign(top - from);
    window.scrollTo({ top: travel >= swipeThreshold ? top : from, behavior: 'smooth' });
  }

  const controller = new AbortController();
  const { signal } = controller;
  window.addEventListener('keydown', onKey, { signal });
  root.addEventListener('wheel', onWheel, { passive: false, signal });
  root.addEventListener('touchstart', onStart, { passive: true, signal });
  root.addEventListener('touchmove', onMove, { passive: false, signal });
  root.addEventListener('touchend', onEnd, { passive: true, signal });
  root.addEventListener('touchcancel', onEnd, { passive: true, signal });
  return () => controller.abort();
}
