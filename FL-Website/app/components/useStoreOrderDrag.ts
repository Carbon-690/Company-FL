import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

type Preview = { from: number; to: number; height: number };

export function useStoreOrderDrag(onDrop: (from: number, to: number) => void) {
  const list = useRef<HTMLOListElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const cancel = useRef<(() => void) | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  useLayoutEffect(() => {
    const element = list.current!;
    // A quick swipe on a title scrolls normally. Only take over a held touch.
    function touchMove(event: TouchEvent) {
      if (event.touches.length > 1) cancel.current?.();
      else if (element.hasAttribute('data-dragging') && event.cancelable) event.preventDefault();
    }
    element.addEventListener('touchmove', touchMove, { passive: false });
    return () => {
      element.removeEventListener('touchmove', touchMove);
      cancel.current?.();
    };
  }, []);

  function start(event: ReactPointerEvent<HTMLDivElement>, from: number) {
    if (!event.isPrimary || event.button !== 0 || cancel.current) return;
    const handle: HTMLDivElement = event.currentTarget;
    const { pointerId, clientY: startY } = event;
    const waitForHold = event.pointerType === 'touch' && !(event.target as Element).closest('[data-grip]');
    const rows = Array.from(list.current!.children) as HTMLElement[];
    const row = rows[from];
    const listeners = new AbortController();
    const { signal } = listeners;
    let y = startY;
    let to = from;
    let frame = 0;
    let moved = false;
    let update: ((time?: number) => void) | undefined;

    function lift() {
      const boxes = rows.map(item => item.getBoundingClientRect());
      const centers = boxes.map(box => box.top + box.height / 2);
      const held = boxes[from];
      const first = boxes[0].top;
      const last = boxes[boxes.length - 1].bottom;
      const initialScroll = window.scrollY;
      const header = parseFloat(getComputedStyle(row).getPropertyValue('--cover-header')) || 0;
      let previousTime = performance.now();
      setPreview({ from, to, height: held.height });

      // Keep the picked-up row between the site header and sticky Save bar.
      // Scrolling changes the list's offset under a stationary pointer.
      update = (time?: number) => {
        // Holding a partially obscured row without moving must not reorder it.
        if (!moved) return;
        const bottom = Math.min(window.innerHeight, actions.current!.getBoundingClientRect().top);
        const offset = window.scrollY - initialScroll;
        const top = Math.max(header, Math.min(bottom - held.height, held.top + y - startY));
        const delta = Math.max(first, Math.min(last - held.height, top + offset)) - held.top;
        row.style.setProperty('--drag-y', `${delta}px`);

        // Move the gap when the leading edge crosses a neighbour's midpoint.
        // Keep DOM order stable until release so pointer capture stays intact.
        let next = from;
        if (delta > 0) {
          while (next < boxes.length - 1 && held.bottom + delta > centers[next + 1]) next++;
        } else {
          while (next > 0 && held.top + delta < centers[next - 1]) next--;
        }
        if (next !== to) {
          to = next;
          setPreview({ from, to, height: held.height });
        }

        if (time !== undefined) {
          const edge = Math.min(64, (bottom - header) / 4);
          const direction = y < header + edge && first - offset < header ? -1 :
            y > bottom - edge && last - offset > bottom ? 1 : 0;
          if (direction) {
            window.scrollBy({ top: direction * Math.min(24, (time - previousTime) * .6), behavior: 'instant' });
          }
          previousTime = time;
        }
      };
      const follow = (time: number) => {
        update?.(time);
        frame = requestAnimationFrame(follow);
      };
      update();
      frame = requestAnimationFrame(follow);
    }

    const timer = window.setTimeout(lift, 240);
    function finish(drop = false) {
      listeners.abort();
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      cancel.current = null;
      if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
      if (!update) return;
      row.style.removeProperty('--drag-y');
      setPreview(null);
      if (drop && to !== from) onDrop(from, to);
    }
    const abort = () => finish();
    cancel.current = abort;
    handle.setPointerCapture(pointerId);
    handle.addEventListener('pointermove', move => {
      if (move.pointerId !== pointerId) return;
      y = move.clientY;
      if (!moved && Math.abs(y - startY) <= 6) return;
      moved = true;
      if (!update) {
        if (waitForHold) return abort();
        window.clearTimeout(timer);
        lift();
      }
    }, { signal });
    handle.addEventListener('pointerup', up => {
      if (up.pointerId !== pointerId) return;
      y = up.clientY;
      update?.();
      finish(true);
    }, { signal });
    handle.addEventListener('pointercancel', abort, { signal });
    handle.addEventListener('lostpointercapture', abort, { signal });
    window.addEventListener('blur', abort, { signal });
    window.addEventListener('resize', abort, { signal });
    window.addEventListener('keydown', key => { if (key.key === 'Escape') abort(); }, { signal });
  }

  function position(index: number) {
    if (!preview) return index;
    const { from, to } = preview;
    if (index === from) return to;
    if (index > from && index <= to) return index - 1;
    if (index < from && index >= to) return index + 1;
    return index;
  }

  return { list, actions, start, preview, position };
}
