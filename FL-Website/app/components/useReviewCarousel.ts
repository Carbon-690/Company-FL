import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

const DRIFT_SPEED = 18; // CSS pixels per second, independent of card width.
const wrap = (value: number, count: number) => count ? (value % count + count) % count : 0;

export function useReviewCarousel(count: number, viewport: RefObject<HTMLDivElement | null>) {
  const [position, setPosition] = useState(count);
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(1);
  const [moving, setMoving] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [focused, setFocused] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const current = useRef(count);
  const reported = useRef(count);
  const busy = useRef(false);
  const pending = useRef<1 | -1 | null>(null);
  const rebase = useRef(0);
  const canMove = count > visible;
  const index = wrap(position, count);

  const move = useCallback((direction: 1 | -1) => {
    if (!canMove || !step) return;
    if (busy.current) {
      // Keep one latest intent, so rapid arrow presses cannot corrupt a loop.
      pending.current = direction;
      return;
    }
    const next = Math.floor(current.current) + direction;
    setAnnouncement(`Review ${wrap(next, count) + 1} of ${count}`);
    if (reduced) {
      current.current = count + wrap(next, count);
      setAnimate(false);
    } else {
      busy.current = true;
      current.current = next;
      setAnimate(true);
      setMoving(true);
    }
    reported.current = Math.floor(current.current);
    setPosition(reported.current);
  }, [canMove, count, reduced, step]);

  const finish = useCallback(() => {
    if (!busy.current) return;
    const normalized = count + wrap(current.current, count);
    current.current = normalized;
    reported.current = normalized;
    setAnimate(false);
    setPosition(normalized);
    // Commit the visually identical middle copy before the next transition.
    rebase.current = requestAnimationFrame(() => {
      rebase.current = requestAnimationFrame(() => {
        busy.current = false;
        setMoving(false);
        const direction = pending.current;
        pending.current = null;
        if (direction) move(direction);
      });
    });
  }, [count, move]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const measure = () => {
      const card = element.querySelector<HTMLElement>('[data-review-card]');
      if (!card) return;
      const gap = parseFloat(getComputedStyle(card.parentElement!).columnGap) || 0;
      const width = card.getBoundingClientRect().width;
      setStep(width + gap);
      const capacity = Math.min(count, Math.max(1, Math.floor((element.clientWidth + gap + 1) / (width + gap))));
      setVisible(capacity);
      cancelAnimationFrame(rebase.current);
      busy.current = false;
      pending.current = null;
      current.current = count + (count <= capacity ? 0 : wrap(current.current, count));
      reported.current = Math.floor(current.current);
      setPosition(reported.current);
      setAnimate(false);
      setMoving(false);
    };
    const size = new ResizeObserver(measure);
    size.observe(element);
    measure();
    const visibility = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting && entry.intersectionRatio >= .25), { threshold: [0, .25] });
    visibility.observe(element);
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const preferenceChanged = () => {
      setReduced(preference.matches);
      if (preference.matches) measure();
    };
    const documentChanged = () => setHidden(document.hidden);
    preferenceChanged();
    documentChanged();
    preference.addEventListener('change', preferenceChanged);
    document.addEventListener('visibilitychange', documentChanged);
    return () => {
      size.disconnect();
      visibility.disconnect();
      preference.removeEventListener('change', preferenceChanged);
      document.removeEventListener('visibilitychange', documentChanged);
      cancelAnimationFrame(rebase.current);
    };
  }, [count, viewport]);

  useLayoutEffect(() => {
    const track = viewport.current?.querySelector<HTMLElement>('ol');
    track?.style.setProperty('--review-offset', `${canMove ? -current.current * step : 0}px`);
  }, [position, step, canMove, animate, viewport]);

  useEffect(() => {
    if (!canMove || !step || !inView || hidden || paused || dragging || focused || reduced || moving) return;
    const track = viewport.current?.querySelector<HTMLElement>('ol');
    if (!track) return;
    let frame = 0;
    let previous: number | null = null;
    const drift = (time: number) => {
      if (busy.current) return;
      if (previous !== null) {
        // Cap delayed frames so returning from a suspended tab never jumps.
        current.current += Math.min(time - previous, 64) * DRIFT_SPEED / (1_000 * step);
        if (current.current >= count * 2) current.current -= count;
        track.style.setProperty('--review-offset', `${-current.current * step}px`);
        const first = Math.floor(current.current);
        // Only the newly leading card changes React/accessibility state.
        if (first !== reported.current) {
          reported.current = first;
          setPosition(first);
        }
      }
      previous = time;
      frame = requestAnimationFrame(drift);
    };
    frame = requestAnimationFrame(drift);
    return () => cancelAnimationFrame(frame);
  }, [canMove, step, count, inView, hidden, paused, dragging, focused, reduced, moving, viewport]);

  return { position, index, step, visible, canMove, animate, reduced, paused, announcement,
    move, finish, setPaused, setDragging, setFocused };
}
